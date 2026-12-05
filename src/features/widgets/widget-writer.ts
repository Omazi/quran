/**
 * Writes « Mon jardin »'s snapshot and its pictures for the widgets (D80), from the app's data.
 * The pieces that touch the phone (the App Group, the assets) are injected: the tests give fakes.
 */
import type { WidgetFiles, WidgetPictureCopy } from '@/data/widgets';
import type { GardenArt, GardenImageSource } from '@/features/garden';

import { WIDGET_KINDS } from './config';
import {
  buildWidgetSnapshot,
  firstWaterPagesOf,
  type WidgetSnapshot,
  type WidgetSnapshotInput,
} from './widget-snapshot';

/** Gives the file a garden picture is in on this phone: a bundled asset is copied out first. */
export type ResolvePicture = (source: GardenImageSource) => Promise<string | null>;

export interface WidgetWriterDependencies {
  readonly files: WidgetFiles;
  readonly resolvePicture: ResolvePicture;
}

/** The files a snapshot names, and where each one is on this phone. Null if one cannot be had. */
export async function pictureCopies(
  snapshot: WidgetSnapshot,
  art: GardenArt,
  resolvePicture: ResolvePicture,
): Promise<WidgetPictureCopy[] | null> {
  const copies = new Map<string, WidgetPictureCopy>();
  for (const picture of snapshot.pictures) {
    const wanted: [string, GardenImageSource | undefined][] = [
      [picture.baseFile, art.base(picture.base)],
    ];
    if (picture.water !== null && picture.waterFile !== null) {
      const firstWater = firstWaterPagesOf(picture.water);
      wanted.push([
        picture.waterFile,
        firstWater === null ? art.water(picture.water) : art.firstWater?.(firstWater),
      ]);
    }
    for (const [file, source] of wanted) {
      if (copies.has(file)) continue;
      const uri = source === undefined ? null : await resolvePicture(source);
      if (uri === null) return null;
      copies.set(file, { file, sourceUri: uri });
    }
  }
  return [...copies.values()];
}

export type WidgetWriteResult = 'written' | 'unavailable' | 'failed';

/**
 * Builds the snapshot and leaves it for the widgets, then asks them to redraw. A journal the home
 * model cannot read, or a picture that cannot be had, leaves the last good snapshot in place: a
 * widget never shows a wrong garden, only an older one.
 */
export async function writeWidgetSnapshot(
  input: Omit<WidgetSnapshotInput, 'art'> & { readonly art: GardenArt },
  { files, resolvePicture }: WidgetWriterDependencies,
): Promise<WidgetWriteResult> {
  if (!files.isAvailable()) return 'unavailable';
  try {
    const snapshot = buildWidgetSnapshot({
      ...input,
      art: {
        key: input.art.key,
        images: input.art.images,
        hasFirstWater: (pages) => input.art.firstWater?.(pages) !== undefined,
      },
    });
    const copies = await pictureCopies(snapshot, input.art, resolvePicture);
    if (copies === null) {
      console.warn('The widgets keep their last snapshot: a garden picture could not be had.');
      return 'failed';
    }
    await files.write(JSON.stringify(snapshot), copies);
    files.reload(WIDGET_KINDS.garden);
    return 'written';
  } catch (error) {
    console.warn('The widgets keep their last snapshot.', error);
    return 'failed';
  }
}
