/**
 * PREVIEW ONLY: made-up reading histories that put the garden in each of its states.
 *
 * Used by the tests and by the preview of the home screen (`dev-preview.tsx`). The app itself
 * only shows what the store holds: this folder is loaded only in development or in a test build
 * (see `../state-preview.ts`) and is absent from a production bundle.
 *
 * Each history is a real reading journal, written page by page through the khatm module
 * (`recordPageRead`): the garden and the numbers on screen are then computed by the same code as
 * for a real person. Nothing here is saved anywhere.
 */

import { DEFAULT_GARDEN_CONFIG } from '@/domain/garden';
import {
  EMPTY_JOURNAL,
  recordPageRead,
  type HizbPageRange,
  type ReadingJournal,
} from '@/domain/khatm';
import { addDays, type LocalDate } from '@/domain/shared/local-date';

import type { HomeSource } from '../home-model';

export const READING_HISTORIES = [
  /** The first day: nothing read yet. */
  'bare-earth',
  /** The first day, two pages read today: the first hizb begins (the channels are dug). */
  'first-pages',
  /** The first day, the very first page read: the basin is full (D111, « L'eau d'abord »). */
  'first-page',
  /** Six pages of the first hizb, one of them today: the water half way along the arms. */
  'six-pages',
  /** The first hizb finished today: the water flows to the four ends, the first tree starts. */
  'first-hizb-done',
  /** The first hizb finished, two pages into the second, then four days without reading. */
  'young-left',
  /**
   * The same young garden left until the garden module calls it dead (14 days): the screen shows
   * the young garden waiting for water, not the dead earth (owner, 5 December 2026, D115).
   */
  'young-dry',
  /**
   * The first tree growing (D116, « un arbre au bord de l'eau »): five pages a day for four days,
   * the water finished, ten pages into the second hizb. The fourth day of the validated planche.
   */
  'first-tree-growing',
  /** The first tree standing: the second hizb finished today, the first bed still to come. */
  'first-tree',
  /** Hizb 24, read every day, three pages already read today. */
  'thriving',
  /** The same day once the day's goal is reached: « Objectif atteint », the thread gold (D142). */
  'goal-reached',
  /** The same garden after 3 days without reading. */
  'thirsty',
  /** After 6 days. */
  'wilting',
  /** After 10 days. */
  'dying',
  /** After 14 days. */
  'dead',
  /** After 14 days, on the day one page is read again. */
  'recovering',
  /** The 604 pages read, the last ones today. */
  'khatma-complete',
] as const;

export type ReadingHistoryName = (typeof READING_HISTORIES)[number];

/** The numbers of the histories. They are examples, not rules of the app. */
export const READING_HISTORY_CONFIG = {
  /** The goal of the example in the specification: "3 pages sur 5". */
  dailyGoalPages: 5,
  /** Any seed gives a valid garden; this one is fixed so that the histories never change. */
  userSeed: 2026,
  /** The hizb the garden of the histories has reached. */
  gardenHizb: 24,
  /** Pages read on each day of the made-up history of the garden. */
  gardenPagesPerDay: 10,
  /** Pages already read today in the thriving history. */
  pagesReadToday: 3,
  /** Pages read today in the first-pages history (the owner's TestFlight: « 2 pages sur 11 »). */
  firstPagesToday: 2,
  /** Pages read on each day of the made-up complete khatma. */
  khatmaPagesPerDay: 20,
  /** The young garden (D111): the pages of the six-pages history, and those read today. */
  sixPages: 6,
  sixPagesToday: 1,
  /** The pages of the young garden left without reading: the first hizb and two pages more. */
  youngLeftPages: 13,
  /** Its full days without reading (the owner's capture: « 4 jours sans eau »). */
  youngLeftDays: 4,
  /** The first tree (D116): the days read, at the daily goal, when it is ten pages grown. */
  firstTreeDays: 4,
  /**
   * The seed of the histories of the young garden, from the first day to the first tree: one
   * person's garden, whose first garden starts the cycle of species at the pomegranate, the
   * garden of the mockups (« Un grenadier pousse »). With the seed above the first tree is a fig:
   * the photographs said « Un figuier pousse » the day the first hizb ended and « Un grenadier
   * pousse » the day after (D117). A test reads the catalogue of this seed.
   */
  firstTreeSeed: 2032,
} as const;

/** The histories of the young garden: the same person from the bare earth to the first tree. */
const YOUNG_GARDEN_HISTORIES: ReadonlySet<ReadingHistoryName> = new Set([
  'bare-earth',
  'first-pages',
  'first-page',
  'six-pages',
  'first-hizb-done',
  'young-left',
  'young-dry',
  'first-tree-growing',
  'first-tree',
]);

/** The seed of the garden of a history: the garden of the mockups for the young garden. */
function seedOf(name: ReadingHistoryName): number {
  return YOUNG_GARDEN_HISTORIES.has(name)
    ? READING_HISTORY_CONFIG.firstTreeSeed
    : READING_HISTORY_CONFIG.userSeed;
}

/**
 * Days without reading of each history of a drying garden: the days on which the garden module
 * gives a new phase to a garden that was in full health. Read from its settings, not copied.
 */
const DAYS_WITHOUT_READING = {
  thirsty: DEFAULT_GARDEN_CONFIG.thirstyMinDroughtDays,
  wilting: DEFAULT_GARDEN_CONFIG.wiltingMinDroughtDays,
  dying: DEFAULT_GARDEN_CONFIG.dyingMinDroughtDays,
  dead: DEFAULT_GARDEN_CONFIG.droughtDaysToDeath,
} as const;

/**
 * Reads the pages from `firstPage` to `lastPage` in order, `pagesPerDay` a day, without missing
 * a day, the last ones on `lastDay`.
 */
function readPages(
  journal: ReadingJournal,
  firstPage: number,
  lastPage: number,
  pagesPerDay: number,
  lastDay: LocalDate,
): ReadingJournal {
  const pageCount = lastPage - firstPage + 1;
  const lastDayIndex = Math.ceil(pageCount / pagesPerDay) - 1;
  let next = journal;
  for (let index = 0; index < pageCount; index += 1) {
    const dayIndex = Math.floor(index / pagesPerDay);
    next = recordPageRead(next, {
      page: firstPage + index,
      date: addDays(lastDay, dayIndex - lastDayIndex),
    });
  }
  return next;
}

/** The last page of a hizb, from the structure of the mushaf. */
function lastPageOfHizb(hizb: number, hizbPageRanges: readonly HizbPageRange[]): number {
  const range = hizbPageRanges.find((candidate) => candidate.hizb === hizb);
  if (range === undefined) throw new RangeError(`There is no hizb ${hizb} in the page ranges.`);
  return range.lastPage;
}

/** The first page of the mushaf, from its structure. */
function firstPageOf(hizbPageRanges: readonly HizbPageRange[]): number {
  const firstPage = hizbPageRanges[0]?.firstPage;
  if (firstPage === undefined) throw new RangeError('The hizb page ranges are empty.');
  return firstPage;
}

/** A garden at the hizb of the histories, last watered `daysWithoutReading` full days ago. */
function gardenJournal(
  daysWithoutReading: number,
  today: LocalDate,
  hizbPageRanges: readonly HizbPageRange[],
): ReadingJournal {
  const firstPage = hizbPageRanges[0]?.firstPage;
  if (firstPage === undefined) throw new RangeError('The hizb page ranges are empty.');
  return readPages(
    EMPTY_JOURNAL,
    firstPage,
    lastPageOfHizb(READING_HISTORY_CONFIG.gardenHizb, hizbPageRanges),
    READING_HISTORY_CONFIG.gardenPagesPerDay,
    // Today is still open: the days without reading end yesterday.
    addDays(today, -(daysWithoutReading + 1)),
  );
}

function buildJournal(
  name: ReadingHistoryName,
  today: LocalDate,
  hizbPageRanges: readonly HizbPageRange[],
): ReadingJournal {
  switch (name) {
    case 'bare-earth':
      return EMPTY_JOURNAL;
    case 'first-pages': {
      const firstPage = hizbPageRanges[0]?.firstPage;
      if (firstPage === undefined) throw new RangeError('The hizb page ranges are empty.');
      const count = READING_HISTORY_CONFIG.firstPagesToday;
      return readPages(EMPTY_JOURNAL, firstPage, firstPage + count - 1, count, today);
    }
    case 'first-page': {
      const firstPage = firstPageOf(hizbPageRanges);
      return readPages(EMPTY_JOURNAL, firstPage, firstPage, 1, today);
    }
    case 'six-pages': {
      const firstPage = firstPageOf(hizbPageRanges);
      const { sixPages, sixPagesToday } = READING_HISTORY_CONFIG;
      const before = readPages(
        EMPTY_JOURNAL,
        firstPage,
        firstPage + sixPages - sixPagesToday - 1,
        sixPages - sixPagesToday,
        addDays(today, -1),
      );
      return readPages(
        before,
        firstPage + sixPages - sixPagesToday,
        firstPage + sixPages - 1,
        sixPagesToday,
        today,
      );
    }
    case 'first-hizb-done': {
      // Five pages a day, the last of the hizb today.
      const firstPage = firstPageOf(hizbPageRanges);
      return readPages(
        EMPTY_JOURNAL,
        firstPage,
        lastPageOfHizb(1, hizbPageRanges),
        READING_HISTORY_CONFIG.dailyGoalPages,
        today,
      );
    }
    case 'young-left':
    case 'young-dry': {
      const firstPage = firstPageOf(hizbPageRanges);
      const { youngLeftPages, youngLeftDays, dailyGoalPages } = READING_HISTORY_CONFIG;
      const days = name === 'young-left' ? youngLeftDays : DAYS_WITHOUT_READING.dead;
      return readPages(
        EMPTY_JOURNAL,
        firstPage,
        firstPage + youngLeftPages - 1,
        dailyGoalPages,
        // Today is still open: the days without reading end yesterday.
        addDays(today, -(days + 1)),
      );
    }
    case 'first-tree-growing': {
      // Five pages a day, the last five today: « Hizb 2 : 10 pages sur 11 ».
      const firstPage = firstPageOf(hizbPageRanges);
      const { firstTreeDays, dailyGoalPages } = READING_HISTORY_CONFIG;
      return readPages(
        EMPTY_JOURNAL,
        firstPage,
        firstPage + firstTreeDays * dailyGoalPages - 1,
        dailyGoalPages,
        today,
      );
    }
    case 'first-tree': {
      // Five pages a day, the last of the second hizb today.
      return readPages(
        EMPTY_JOURNAL,
        firstPageOf(hizbPageRanges),
        lastPageOfHizb(2, hizbPageRanges),
        READING_HISTORY_CONFIG.dailyGoalPages,
        today,
      );
    }
    case 'thriving': {
      const untilYesterday = gardenJournal(0, today, hizbPageRanges);
      const nextPage = lastPageOfHizb(READING_HISTORY_CONFIG.gardenHizb, hizbPageRanges) + 1;
      return readPages(
        untilYesterday,
        nextPage,
        nextPage + READING_HISTORY_CONFIG.pagesReadToday - 1,
        READING_HISTORY_CONFIG.pagesReadToday,
        today,
      );
    }
    case 'goal-reached': {
      const untilYesterday = gardenJournal(0, today, hizbPageRanges);
      const nextPage = lastPageOfHizb(READING_HISTORY_CONFIG.gardenHizb, hizbPageRanges) + 1;
      const pages = READING_HISTORY_CONFIG.dailyGoalPages;
      return readPages(untilYesterday, nextPage, nextPage + pages - 1, pages, today);
    }
    case 'thirsty':
    case 'wilting':
    case 'dying':
    case 'dead':
      return gardenJournal(DAYS_WITHOUT_READING[name], today, hizbPageRanges);
    case 'recovering': {
      const dead = gardenJournal(DAYS_WITHOUT_READING.dead, today, hizbPageRanges);
      const nextPage = lastPageOfHizb(READING_HISTORY_CONFIG.gardenHizb, hizbPageRanges) + 1;
      return recordPageRead(dead, { page: nextPage, date: today });
    }
    case 'khatma-complete': {
      const firstPage = hizbPageRanges[0]?.firstPage;
      const lastPage = hizbPageRanges[hizbPageRanges.length - 1]?.lastPage;
      if (firstPage === undefined || lastPage === undefined) {
        throw new RangeError('The hizb page ranges are empty.');
      }
      return readPages(
        EMPTY_JOURNAL,
        firstPage,
        lastPage,
        READING_HISTORY_CONFIG.khatmaPagesPerDay,
        today,
      );
    }
  }
}

/** The journal and settings of a history, as they would be on `today`. Pure. */
export function buildReadingHistory(
  name: ReadingHistoryName,
  today: LocalDate,
  hizbPageRanges: readonly HizbPageRange[],
): HomeSource {
  return {
    journal: buildJournal(name, today, hizbPageRanges),
    settings: {
      dailyGoalPages: READING_HISTORY_CONFIG.dailyGoalPages,
      userSeed: seedOf(name),
      lastOpenedPage: null,
      pauses: [],
    },
  };
}
