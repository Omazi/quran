import { useEffect } from 'react';

import { prefetchGardenModels } from '@/data/garden-art';
import type { Progression } from '@/domain/levels';

/**
 * From this many hizb of a khatma on (the last tenth of it, roughly a week at a page or two a
 * day), the 3D model of the next level's garden is fetched ahead (D162): the new garden is there
 * the moment the khatma ends.
 */
export const FETCH_NEXT_GARDEN_FROM_HIZB = 50;

/** The levels whose 3D model the person's own progress asks to have ahead (D162). */
export function levelsToFetchAhead(progression: Progression | null): number[] {
  if (progression === null) return [];
  const { level, hizbCompleted, maxLevel } = progression;
  if (level >= maxLevel || hizbCompleted < FETCH_NEXT_GARDEN_FROM_HIZB) return [];
  return [level + 1];
}

/**
 * Fetches ahead, in the background, the 3D models of these levels (src/data/garden-art: once per
 * level while the app runs, models only). The same levels in another order ask nothing new.
 */
export function usePrefetchGardens(levels: readonly number[]): void {
  const key = [...new Set(levels)].sort((a, b) => a - b).join(',');
  useEffect(() => {
    if (key === '') return;
    prefetchGardenModels(key.split(',').map(Number));
  }, [key]);
}
