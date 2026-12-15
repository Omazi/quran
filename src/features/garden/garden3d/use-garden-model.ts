import { useEffect, useState } from 'react';

import { LEVEL_1_ART, type GardenArt } from '../garden-art';
import { readGardenModel, type GardenModel } from './garden-model';
import { parseGlb } from './glb';

/** What the 3D garden has to draw: nothing yet, the model, or nothing ever (the picture stays). */
export type GardenModelStatus =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly model: GardenModel }
  | { readonly status: 'failed' };

const shared = new Map<string, Promise<GardenModel>>();

/** What tells a garden's model from another: its own key, or the art's (D162). */
function modelKeyOf(art: GardenArt): string {
  return art.modelKey ?? art.key;
}

/**
 * A garden's model, read once for the whole app: the home screen and a friend's page share it.
 * A failure is not kept, so that a later screen can try again.
 */
export function loadGardenModel(art: GardenArt = LEVEL_1_ART): Promise<GardenModel> {
  const key = modelKeyOf(art);
  let model = shared.get(key);
  if (model === undefined) {
    model = art
      .loadModel()
      .then((bytes) => readGardenModel(parseGlb(bytes)))
      .catch((error: unknown) => {
        shared.delete(key);
        throw error;
      });
    shared.set(key, model);
  }
  return model;
}

/** For tests: forget the models read. */
export function forgetGardenModel(): void {
  shared.clear();
}

export function useGardenModel(
  art: GardenArt = LEVEL_1_ART,
  /** False: not read yet (the home garden waits for the entrance to be gone, D149). */
  isEnabled = true,
): GardenModelStatus {
  // The status of one garden: another garden (a new level) is loading until its own arrives. The
  // same model under a new art (its pictures arrived, D162) keeps its status: nothing reloads.
  const key = modelKeyOf(art);
  const [loaded, setLoaded] = useState<{ key: string; status: GardenModelStatus } | null>(null);
  useEffect(() => {
    if (!isEnabled) return undefined;
    let isCurrent = true;
    loadGardenModel(art).then(
      (model) => {
        if (isCurrent) setLoaded({ key, status: { status: 'ready', model } });
      },
      (error: unknown) => {
        console.warn('The 3D garden could not be loaded; the picture stays.', error);
        if (isCurrent) setLoaded({ key, status: { status: 'failed' } });
      },
    );
    return () => {
      isCurrent = false;
    };
    // The art is read for its model, which its key names.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, isEnabled]);
  return loaded?.key === key ? loaded.status : { status: 'loading' };
}
