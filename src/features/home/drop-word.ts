import type { GardenElementKind } from '@/domain/garden';
import type { GrowthMoment } from '@/features/garden';

/**
 * Which element the drop's word names (« Une goutte pour le grenadier », D90): the element the
 * drop falls on. Page after page, the element that grows; for a finished hizb, the element it
 * finished (D122: its plant now ends its growth in front of the person, and the word named the
 * element to come).
 */
export function dropWordKind({
  moment,
  growing,
  finished,
}: {
  readonly moment: GrowthMoment | null;
  readonly growing: GardenElementKind | null;
  readonly finished: GardenElementKind | null;
}): GardenElementKind | null {
  if (moment === 'hizb-done' && finished !== null) return finished;
  return growing;
}
