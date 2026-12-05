/**
 * The made-up histories of the young garden (D111), for the preview of the states and the screen
 * check: day one, one page, six pages, the first hizb finished, the young garden left four days.
 */
import { quranStructure } from '@/data/quran';
import { parseLocalDate } from '@/domain/shared/local-date';
import { firstWaterPage, gardenStage } from '@/features/garden';

import {
  buildReadingHistory,
  READING_HISTORIES,
  type ReadingHistoryName,
} from '../dev-preview/reading-histories';
import { homeFramingOf, homePlanOf, homeRingOf, waterMoodOf } from '../home-garden';
import { buildHomeModel, type HomeReadyModel } from '../home-model';

const TODAY = parseLocalDate('2026-12-05');
const RANGES = quranStructure.hizbPageRanges();

function modelOf(history: ReadingHistoryName): HomeReadyModel {
  return buildHomeModel({
    ...buildReadingHistory(history, TODAY, RANGES),
    today: TODAY,
    hizbPageRanges: RANGES,
  });
}

describe('the histories of the young garden', () => {
  it('are offered with the others', () => {
    for (const name of ['first-page', 'six-pages', 'first-hizb-done', 'young-left'] as const) {
      expect(READING_HISTORIES).toContain(name);
    }
  });

  it('one page: the basin is full, today', () => {
    const model = modelOf('first-page');
    expect(model.layout).toBe('growing');
    expect(model.growingPages).toEqual({ read: 1, total: 11 });
    expect(model.today.pagesRead).toBe(1);
    expect(firstWaterPage(model.garden)).toBe(1);
    expect(homeFramingOf(model)).toBe('island');
  });

  it('six pages: the water half way along the arms, one page today, the goal not reached', () => {
    const model = modelOf('six-pages');
    expect(model.growingPages).toEqual({ read: 6, total: 11 });
    expect(firstWaterPage(model.garden)).toBe(6);
    expect(
      waterMoodOf({ pagesShown: model.today.pagesRead, goalPages: model.today.goalPages }),
    ).toBe('running');
    expect(homeRingOf(model)).toEqual({ shows: true, place: 'growth' });
  });

  it('the first hizb finished today: the water flows to the four ends, the paving starts', () => {
    const model = modelOf('first-hizb-done');
    expect(model.hizb.completed).toBe(1);
    expect(model.layout).toBe('growing');
    expect(gardenStage(model.garden)).toMatchObject({ count: 1, water: 2 });
    expect(firstWaterPage(model.garden)).toBeNull();
    expect(homeFramingOf(model)).toBe('island');
  });

  it('the young garden left four days: a dry bed, the plan and the ring that wait', () => {
    const model = modelOf('young-left');
    expect(model.hizb.completed).toBe(1);
    expect(model.layout).toBe('thirsty');
    expect(model.drought?.daysWithoutReading).toBe(4);
    expect(gardenStage(model.garden)).toMatchObject({ count: 1, water: 0 });
    expect(homeFramingOf(model)).toBe('island');
    expect(
      (homePlanOf(model, model.growingPages?.read ?? null, true) ?? []).filter(Boolean),
    ).toHaveLength(4);
    expect(homeRingOf(model)).toEqual({ shows: true, place: 'centre' });
  });
});
