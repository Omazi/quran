import { useEffect, useRef, useState } from 'react';

import {
  installedGardenArtFiles,
  loadGardenArtFiles,
  loadGardenModelFiles,
  type GardenArtFiles,
  type GardenModelFiles,
} from '@/data/garden-art';
import type { GardenStyleId } from '@/domain/levels';
import {
  LEVEL_1_ART,
  modelOnlyGardenArt,
  packedGardenArt,
  type GardenArt,
} from '@/features/garden';

import { packLevelOf } from './garden-style-art';
import { thumbnailGardenArt } from './thumbnail-art';

/**
 * What draws a garden style now (D162: never another garden in the place of the right one):
 *
 * - `ready`: its own art. `hasPictures` false when only its 3D model is on the device (the 3D
 *   garden draws it; there is no still picture, no thumbnail yet).
 * - `loading`: nothing of it yet. No art: the screen says that the garden is coming.
 * - `unavailable`: it cannot be had now (offline, a server down, a file that failed its check).
 *   No art: the screen says so and offers `retry`.
 *
 * Until D162 the first garden stood in for a level garden, under a colour cast, until its pack was
 * on the device: the owner saw his friends' first garden in the place of their own (14 December
 * 2026, TestFlight 148).
 */
export type StyleArt =
  | {
      readonly status: 'ready';
      readonly art: GardenArt;
      readonly hasPictures: boolean;
      /**
       * D163: when `art` has no pictures (its model alone), the thumbnails of its level shipped
       * with the app: a picture of the right garden for what needs one (the shared image).
       */
      readonly pictureArt?: GardenArt;
    }
  | { readonly status: 'loading'; readonly art: null }
  | { readonly status: 'unavailable'; readonly art: null; readonly retry: () => void };

export interface GardenArtLoaders {
  /**
   * What the screen needs: `model`, the 3D garden alone (a friend's page, a badge's garden), whose
   * pictures are taken only if they are already on the device; `pictures`, the pictures alone (a
   * thumbnail, the widget); `both` (default), the 3D garden first, then its pictures (the person's
   * own garden on the home and the profile); `pictures-on-device`, the pictures only if they are
   * already on the device, nothing downloaded (`unavailable` else); `thumbnail`, the thumbnails
   * shipped with the app (D163: a card, a badge, « Mes jardins »), at once, nothing loaded.
   */
  readonly need?: 'model' | 'pictures' | 'both' | 'pictures-on-device' | 'thumbnail';
  readonly loadModel?: (level: number) => Promise<GardenModelFiles>;
  readonly loadPack?: (level: number) => Promise<GardenArtFiles>;
  readonly installedPack?: (level: number) => Promise<GardenArtFiles | null>;
}

const READY_FIRST: StyleArt = Object.freeze({
  status: 'ready',
  art: LEVEL_1_ART,
  hasPictures: true,
});
const LOADING: StyleArt = Object.freeze({ status: 'loading', art: null });

type Loaded =
  | { readonly kind: 'model'; readonly art: GardenArt }
  | { readonly kind: 'pictures'; readonly art: GardenArt }
  | { readonly kind: 'failed' };

/** The art of a pack, or null when its pictures are not of the size the scene is laid out for. */
function picturesOf(files: GardenArtFiles): GardenArt | null {
  return packedGardenArt(files);
}

/**
 * The art of `styleId` (null: the level-1 garden, e.g. a friend who hides their level). The model
 * and the pack of a level garden are downloaded the first time a screen shows it, once for the
 * whole app (src/data/garden-art).
 */
export function useGardenArt(
  styleId: GardenStyleId | null,
  {
    need = 'both',
    loadModel = loadGardenModelFiles,
    loadPack = loadGardenArtFiles,
    installedPack = installedGardenArtFiles,
  }: GardenArtLoaders = {},
): StyleArt {
  const level = styleId === null ? null : packLevelOf(styleId);
  // The loaders are read when a level is asked for, not followed: a new function each render
  // (a test, an inline option) must not start a download again.
  const loaders = useRef({ loadModel, loadPack, installedPack });
  useEffect(() => {
    loaders.current = { loadModel, loadPack, installedPack };
  });
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{
    readonly key: string;
    readonly value: Loaded;
  } | null>(null);
  const key = `${level}-${need}-${attempt}`;

  useEffect(() => {
    if (level === null || need === 'thumbnail') return undefined;
    let isCurrent = true;
    let hasPictures = false;
    const show = (value: Loaded) => {
      if (isCurrent) setLoaded({ key, value });
    };
    const { loadModel: model, loadPack: pack, installedPack: installed } = loaders.current;
    const onModel = (files: GardenModelFiles) => {
      if (!hasPictures) show({ kind: 'model', art: modelOnlyGardenArt(files) });
    };
    const onPictures = (files: GardenArtFiles | null): boolean => {
      const art = files === null ? null : picturesOf(files);
      if (art === null) return false;
      hasPictures = true;
      show({ kind: 'pictures', art });
      return true;
    };
    const warn = (what: string) => (error: unknown) =>
      console.warn(`The ${what} of the garden of level ${level} is not available.`, error);

    if (need === 'model') {
      installed(level)
        .catch(() => null)
        .then((files) => (onPictures(files) ? undefined : model(level).then(onModel)))
        .catch((error: unknown) => {
          warn('model')(error);
          show({ kind: 'failed' });
        });
    } else if (need === 'pictures-on-device') {
      installed(level)
        .catch(() => null)
        .then((files) => {
          if (!onPictures(files)) show({ kind: 'failed' });
        });
    } else if (need === 'pictures') {
      pack(level)
        .then((files) => {
          if (!onPictures(files)) throw new Error('pictures of another size');
        })
        .catch((error: unknown) => {
          warn('pictures')(error);
          show({ kind: 'failed' });
        });
    } else {
      // Both gone: nothing to draw. One of them is enough: the model alone for the 3D garden.
      const gone = { model: false, pictures: false };
      const failed = (what: 'model' | 'pictures') => (error: unknown) => {
        warn(what)(error);
        gone[what] = true;
        if (gone.model && gone.pictures) show({ kind: 'failed' });
      };
      model(level).then(onModel, failed('model'));
      pack(level).then((files) => {
        if (!onPictures(files)) failed('pictures')(new Error('pictures of another size'));
      }, failed('pictures'));
    }
    return () => {
      isCurrent = false;
    };
    // `key` holds the level, the need and the attempt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (level === null) return READY_FIRST;
  if (need === 'thumbnail') {
    const thumbnail = thumbnailGardenArt(level);
    return thumbnail === null
      ? { status: 'unavailable', art: null, retry: () => undefined }
      : { status: 'ready', art: thumbnail, hasPictures: true };
  }
  if (loaded === null || loaded.key !== key) return LOADING;
  const { value } = loaded;
  if (value.kind === 'failed') {
    return { status: 'unavailable', art: null, retry: () => setAttempt((n) => n + 1) };
  }
  if (value.kind === 'pictures') return { status: 'ready', art: value.art, hasPictures: true };
  const pictureArt = thumbnailGardenArt(level);
  return pictureArt === null
    ? { status: 'ready', art: value.art, hasPictures: false }
    : { status: 'ready', art: value.art, hasPictures: false, pictureArt };
}
