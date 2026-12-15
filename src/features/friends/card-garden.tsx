import type { GardenState } from '@/domain/garden';
import { styleOfLevel } from '@/domain/levels';
import { GardenScene } from '@/features/garden';
import { GardenThumb } from '@/features/gardens';

/**
 * The garden on a friend's card (D162, D163): the garden of their level, in its state, never the
 * first one in its place. The first garden is in the app whole; a later one is drawn from the
 * thumbnails shipped with the app (the nearest sampled step): the list downloads nothing.
 */
export function CardGarden({ state, level }: { state: GardenState; level?: number | null }) {
  const styleId = level === undefined || level === null ? null : styleOfLevel(level);
  if (styleId === null || styleId === 'fountain-courtyard') {
    return <GardenScene state={state} size="band" />;
  }
  return <GardenThumb styleId={styleId} state={state} />;
}
