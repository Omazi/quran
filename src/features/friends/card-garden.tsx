import type { GardenState } from '@/domain/garden';
import { styleOfLevel } from '@/domain/levels';
import { GardenScene } from '@/features/garden';
import { GardenThumb } from '@/features/gardens';

/**
 * The garden on a friend's card (D162): the garden of their level, never the first one in its
 * place. The first garden is in the app; a later one's pictures are drawn when its pack is
 * already on the phone (the person's own levels, a level already seen), else the plot's quiet
 * silhouette: the list downloads no pack of 25 to 37 MB for a card.
 */
export function CardGarden({ state, level }: { state: GardenState; level?: number | null }) {
  const styleId = level === undefined || level === null ? null : styleOfLevel(level);
  if (styleId === null || styleId === 'fountain-courtyard') {
    return <GardenScene state={state} size="band" />;
  }
  return <GardenThumb styleId={styleId} state={state} downloads={false} />;
}
