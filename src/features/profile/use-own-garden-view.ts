import { useMemo } from 'react';

import {
  ownGardenView,
  parseBadgeParam,
  useProgression,
  type GardenView,
} from '@/features/gardens';

import { useProfileGarden } from './use-profile-garden';

/**
 * The garden a badge of the person's own shelf opens (`/garden-view?badge=khatma-2`): a completed
 * khatma's garden whole, the garden in progress as it is now. Null for an address that names no
 * badge of theirs, or while the progression cannot be computed.
 */
export function useOwnGardenView(badge: string | undefined): GardenView | null {
  const progression = useProgression();
  const garden = useProfileGarden();
  return useMemo(() => {
    const parsed = parseBadgeParam(badge);
    if (progression === null || parsed === null) return null;
    return ownGardenView(progression, garden, parsed);
  }, [badge, progression, garden]);
}
