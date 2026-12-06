/**
 * CHECK BUILD ONLY (loaded through `door.ts`). What the phone remembers of a made-up history,
 * beside the history itself: the growth last shown, the moments seen once, the tip seen once.
 *
 * A real person in the state of a history has already seen it happen: the garden is at rest. The
 * check's launches follow each other on one install, each with another history, and what one
 * launch left made the next one play a growth that no person in that state would see (the young
 * garden left four days « grew » from the launch before it, the camera away and the header gone
 * in its photograph: iOS check of 1cf9609, D117). Each seed now writes this memory too.
 */

import type { HizbPageRange } from '@/domain/khatm';
import type { LocalDate } from '@/domain/shared/local-date';
import { GROWTH_MEMORY_KEY } from '@/features/garden/garden3d/use-growth-playback';
import {
  growingTarget,
  readGrowthMemory,
  rememberGrowth,
  writeGrowthMemory,
} from '@/features/garden/growth-motion';
import { buildHomeModel, type HomeSource } from '@/features/home';
import { CONTEMPLATE_TIP } from '@/features/home/config';
import { FIRST_MOMENTS, writeFirstMoments } from '@/features/home/first-moments';
import { homeGardenOf } from '@/features/home/home-garden';
import type { KeyValueStorage } from '@/store';

import type { CheckMoment } from './parse';

/** One thing the phone keeps: its key, and its text (null: nothing kept). */
export type StoryMemory = readonly (readonly [key: string, text: string | null])[];

/**
 * What the phone of a person in the state of `source` remembers. `moment`: the moment the check
 * wants to see happen, which this person has therefore not seen yet.
 */
export function storyMemoryOf(
  source: HomeSource,
  today: LocalDate,
  hizbPageRanges: readonly HizbPageRange[],
  moment: CheckMoment | null = null,
): StoryMemory {
  const model = buildHomeModel({ ...source, today, hizbPageRanges });
  const empty = readGrowthMemory(null);
  if (model.status !== 'ready') {
    return [
      [GROWTH_MEMORY_KEY, writeGrowthMemory(empty)],
      [FIRST_MOMENTS.storageKey, null],
      [CONTEMPLATE_TIP.storageKey, null],
    ];
  }
  // The garden as the home screen draws it (a young garden waiting for water keeps its ground).
  const target = growingTarget(homeGardenOf(model));
  const shown =
    target === null || moment === 'first-water'
      ? empty
      : rememberGrowth(empty, target.plant, target.growth);
  // The first water is seen with the first page; the first goal, the first day it is reached.
  const pagesByDay = new Map<string, number>();
  for (const entry of source.journal) {
    pagesByDay.set(entry.date, (pagesByDay.get(entry.date) ?? 0) + 1);
  }
  const goal = source.settings.dailyGoalPages;
  const hasReachedGoal = [...pagesByDay.values()].some((pages) => goal > 0 && pages >= goal);
  const seen =
    moment === 'first-water'
      ? { water: false, goal: false }
      : { water: source.journal.length > 0, goal: hasReachedGoal };
  // « Appuie longuement… » comes once, when the garden is calm after the first page read: seen
  // by whoever has read, unless the moment of that first page is still to play.
  const hasSeenTip = source.journal.length > 0 && moment === null;
  return [
    [GROWTH_MEMORY_KEY, writeGrowthMemory(shown)],
    [FIRST_MOMENTS.storageKey, writeFirstMoments(seen)],
    [CONTEMPLATE_TIP.storageKey, hasSeenTip ? '1' : null],
  ];
}

/** Writes it on the phone. A phone that cannot keep it: the picture is taken anyway. */
export async function writeStoryMemory(
  storage: KeyValueStorage,
  memory: StoryMemory,
): Promise<void> {
  await Promise.all(
    memory.map(([key, text]) =>
      (text === null ? storage.removeItem(key) : storage.setItem(key, text)).catch(() => undefined),
    ),
  );
}
