/**
 * What the home screen tells its garden since « L'eau d'abord » (D111): how it rests, which
 * traces of the gold plan stay, where the ring of light is, and the water of the day.
 */
import { quranStructure } from '@/data/quran';
import { FIRST_BED_HIZB, FIRST_PLANT_HIZB, hasBed, hasPlant } from '@/domain/garden';
import { EMPTY_JOURNAL, recordPageRead } from '@/domain/khatm';
import { addDays, parseLocalDate } from '@/domain/shared/local-date';

import {
  buildReadingHistory,
  READING_HISTORY_CONFIG,
  type ReadingHistoryName,
} from '../dev-preview/reading-histories';
import {
  beforeFirstDrop,
  homeFramingOf,
  homePlanOf,
  homeRingOf,
  waterMoodOf,
} from '../home-garden';
import { isFirstDay } from '../home-title';
import { buildHomeModel, type HomeReadyModel } from '../home-model';
import { isYoungGarden } from '../young-garden';

const TODAY = parseLocalDate('2026-12-05');
const RANGES = quranStructure.hizbPageRanges();

function modelOf(history: ReadingHistoryName): HomeReadyModel {
  return buildHomeModel({
    ...buildReadingHistory(history, TODAY, RANGES),
    today: TODAY,
    hizbPageRanges: RANGES,
  });
}

/** A journal of `pages` pages read in order, the last `today` of them today, the rest before. */
function readerOf(pages: number, today: number, lastReadDaysAgo = 0): HomeReadyModel {
  let journal = EMPTY_JOURNAL;
  for (let page = 1; page <= pages; page += 1) {
    const isToday = page > pages - today;
    journal = recordPageRead(journal, {
      page,
      date: isToday ? addDays(TODAY, -lastReadDaysAgo) : addDays(TODAY, -lastReadDaysAgo - 1),
    });
  }
  return buildHomeModel({
    journal,
    settings: {
      dailyGoalPages: READING_HISTORY_CONFIG.dailyGoalPages,
      userSeed: READING_HISTORY_CONFIG.userSeed,
      lastOpenedPage: null,
      pauses: [],
    },
    today: TODAY,
    hizbPageRanges: RANGES,
  });
}

const beds = (plan: readonly boolean[] | null) => (plan ?? []).slice(0, 4).filter(Boolean).length;
const basin = (plan: readonly boolean[] | null) => (plan ?? []).slice(4).filter(Boolean).length;

describe('how the home garden rests (owner, 5 December 2026)', () => {
  it('shows the whole island until the first bed is laid: bare earth, the water, the first tree', () => {
    expect(homeFramingOf(modelOf('bare-earth'))).toBe('island');
    expect(homeFramingOf(readerOf(6, 3))).toBe('island');
    expect(homeFramingOf(readerOf(15, 4))).toBe('island');
    expect(isYoungGarden(readerOf(15, 4))).toBe(true);
  });

  it('shows the first tree on the whole island: it has a plant, and no bed yet (D116)', () => {
    // 25 pages: hizb 2 is finished (the tree stands), the first bed is being laid.
    const withTree = readerOf(25, 5);
    expect(withTree.hizb.completed).toBe(2);
    expect(isYoungGarden(withTree)).toBe(false);
    expect(homeFramingOf(withTree)).toBe('island');
  });

  it('rests close once the first bed is finished', () => {
    const afterBed = readerOf(31, 5);
    expect(afterBed.hizb.completed).toBe(3);
    expect(homeFramingOf(afterBed)).toBe('close');
    expect(isYoungGarden(afterBed)).toBe(false);
    expect(homeFramingOf(modelOf('thriving'))).toBe('close');
    expect(homeFramingOf(modelOf('thirsty'))).toBe('close');
  });
});

describe('the two rules of the young garden (D115, D116)', () => {
  it('rings and keeps its plan by the garden module’s first plant, rests by its first bed, never by its own count', () => {
    // Hizb 1 to 4 finished, four days without reading: thirsty every time; young until the first
    // tree, the whole island until the first bed.
    for (const pages of [11, 21, 31, 41]) {
      const model = readerOf(pages, 1, 4);
      const young = !hasPlant(model.hizb.completed);
      expect(model.layout).toBe('thirsty');
      expect(isYoungGarden(model)).toBe(young);
      expect(homeRingOf(model).shows).toBe(young);
      expect(homePlanOf(model, null, true) !== null).toBe(young);
      expect(homeFramingOf(model)).toBe(hasBed(model.hizb.completed) ? 'close' : 'island');
    }
    expect(FIRST_PLANT_HIZB).toBe(2);
    expect(FIRST_BED_HIZB).toBe(3);
  });

  it('tells the two apart at the first tree: no longer young, still the whole island', () => {
    const withTree = readerOf(21, 1, 4);
    expect(withTree.hizb.completed).toBe(2);
    expect(withTree.layout).toBe('thirsty');
    expect(isYoungGarden(withTree)).toBe(false);
    // A garden that thirsts: no ring on the basin, no gold plan, and the island whole.
    expect(homeRingOf(withTree).shows).toBe(false);
    expect(homePlanOf(withTree, null, true)).toBeNull();
    expect(homeFramingOf(withTree)).toBe('island');
  });
});

describe('the gold plan the home garden keeps', () => {
  it('shows the whole plan on day one', () => {
    const plan = homePlanOf(modelOf('bare-earth'), 0, true);
    expect(beds(plan)).toBe(4);
    expect(basin(plan)).toBe(2);
  });

  it('keeps the basin’s circles until the drop of the first page lands, then only the beds', () => {
    const onePage = readerOf(1, 1);
    // Back from the reader, the count shown is still 0: the circles wait for the drop.
    expect(basin(homePlanOf(onePage, 0, true))).toBe(2);
    expect(basin(homePlanOf(onePage, 1, true))).toBe(0);
    expect(beds(homePlanOf(onePage, 1, true))).toBe(4);
  });

  it('keeps a bed’s trace until its hizb is finished', () => {
    expect(beds(homePlanOf(readerOf(15, 4), 4, true))).toBe(4);
    expect(beds(homePlanOf(readerOf(31, 5), 0, true))).toBe(3);
    expect(homePlanOf(modelOf('thriving'), 3, true)).toBeNull();
  });

  it('tells again what comes to a young garden left without reading, not to a garden that fades', () => {
    const youngLeft = readerOf(13, 2, 5);
    expect(youngLeft.layout).toBe('thirsty');
    expect(beds(homePlanOf(youngLeft, 2, true))).toBe(4);
    expect(homePlanOf(modelOf('thirsty'), 0, true)).toBeNull();
    expect(homePlanOf(modelOf('wilting'), 0, true)).toBeNull();
  });

  it('keeps to day one for a garden of another level, whose beds are elsewhere', () => {
    expect(beds(homePlanOf(modelOf('bare-earth'), 0, false))).toBe(4);
    expect(homePlanOf(readerOf(6, 3), 3, false)).toBeNull();
  });
});

describe('the ring of light', () => {
  it('waits on the basin on day one, where the first drop will fall', () => {
    expect(homeRingOf(modelOf('bare-earth'))).toEqual({ shows: true, place: 'centre' });
  });

  it('marks what grows once something grows', () => {
    expect(homeRingOf(readerOf(3, 3))).toEqual({ shows: true, place: 'growth' });
    expect(homeRingOf(modelOf('thriving'))).toEqual({ shows: true, place: 'growth' });
  });

  it('waits on the basin of a young garden left without reading', () => {
    expect(homeRingOf(readerOf(13, 2, 5))).toEqual({ shows: true, place: 'centre' });
  });

  it('stays away from a garden that fades and from a complete one', () => {
    expect(homeRingOf(modelOf('thirsty')).shows).toBe(false);
    expect(homeRingOf(modelOf('dying')).shows).toBe(false);
    expect(homeRingOf(modelOf('khatma-complete')).shows).toBe(false);
  });
});

describe('the water of the day', () => {
  it('is calm before the day’s first page', () => {
    expect(waterMoodOf({ pagesShown: 0, goalPages: 5 })).toBe('calm');
  });

  it('runs from the first page of the day', () => {
    expect(waterMoodOf({ pagesShown: 1, goalPages: 5 })).toBe('running');
    expect(waterMoodOf({ pagesShown: 4, goalPages: 5 })).toBe('running');
  });

  it('takes the gold of the day’s line once the goal is reached, and beyond', () => {
    expect(waterMoodOf({ pagesShown: 5, goalPages: 5 })).toBe('golden');
    expect(waterMoodOf({ pagesShown: 9, goalPages: 5 })).toBe('golden');
  });

  it('has no gold without a goal', () => {
    expect(waterMoodOf({ pagesShown: 3, goalPages: 0 })).toBe('running');
  });
});

describe('the words wait for the first drop, as the line of the day does', () => {
  it('keeps the bare earth’s words until the drop of the very first page lands', () => {
    const onePage = readerOf(1, 1);
    expect(isFirstDay(onePage)).toBe(false);
    // Back from the reader, the count shown is still 0: the screen is as it was left.
    expect(isFirstDay(beforeFirstDrop(onePage, 0))).toBe(true);
    // The drop landed: the model as it is.
    expect(beforeFirstDrop(onePage, 1)).toBe(onePage);
  });

  it('changes nothing for any other garden', () => {
    const bare = modelOf('bare-earth');
    expect(beforeFirstDrop(bare, 0)).toBe(bare);
    const later = readerOf(15, 4);
    expect(beforeFirstDrop(later, 0)).toBe(later);
    const thriving = modelOf('thriving');
    expect(beforeFirstDrop(thriving, null)).toBe(thriving);
  });
});
