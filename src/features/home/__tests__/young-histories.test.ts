/**
 * The made-up histories of the young garden (D111), for the preview of the states and the screen
 * check: day one, one page, six pages, the first hizb finished, the young garden left four days,
 * and left fourteen (D115); the first tree growing, then standing (D116).
 */
import { quranStructure } from '@/data/quran';
import { parseLocalDate } from '@/domain/shared/local-date';
import { firstWaterPage, gardenStage, groundShownOf } from '@/features/garden';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';

import {
  buildReadingHistory,
  READING_HISTORIES,
  type ReadingHistoryName,
} from '../dev-preview/reading-histories';
import { homeFramingOf, homePlanOf, homeRingOf, waterMoodOf } from '../home-garden';
import { buildHomeModel, type HomeReadyModel } from '../home-model';
import { homeTitleOf } from '../home-title';
import { isYoungDrought, isYoungGarden } from '../young-garden';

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
    for (const name of [
      'first-page',
      'six-pages',
      'first-hizb-done',
      'young-left',
      'young-dry',
      'first-tree-growing',
      'first-tree',
    ] as const) {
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

  it('the first hizb finished today: the water flows to the four ends, the first tree starts', () => {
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

  it('the young garden left fourteen days: dead for the garden module, waiting on the screen (D115)', () => {
    const model = modelOf('young-dry');
    expect(model.hizb.completed).toBe(1);
    expect(model.garden.phase).toBe('dead');
    expect(model.layout).toBe('thirsty');
    expect(isYoungDrought(model)).toBe(true);
    // Its ground whole and dry, never the dead earth.
    expect(gardenStage(groundShownOf(model.garden))).toMatchObject({ count: 1, water: 0 });
    expect(homeFramingOf(model)).toBe('island');
    expect(homeRingOf(model)).toEqual({ shows: true, place: 'centre' });
  });

  async function frenchTitle(model: HomeReadyModel) {
    const i18n = await showLanguage('fr');
    return homeTitleOf(model, {
      home: i18n.getFixedT('fr', 'home'),
      garden: i18n.getFixedT('fr', 'garden'),
      language: 'fr',
    });
  }

  it('the first tree growing (D116): the fourth day at five pages a day, as on the validated planche', async () => {
    const model = modelOf('first-tree-growing');
    // Twenty pages, the last five today: the water is finished, the tree is ten pages in.
    expect(model.hizb.completed).toBe(1);
    expect(model.hizb.inProgress).toBe(2);
    expect(model.growingPages).toEqual({ read: 10, total: 11 });
    expect(model.today.pagesRead).toBe(5);
    expect(model.streakDays).toBe(4);
    expect(model.layout).toBe('growing');
    expect(model.garden.nextElement?.element).toMatchObject({ id: 'tree-1', kind: 'pomegranate' });
    // The garden of the mockups: its first tree is a pomegranate, and the title names it.
    expect(await frenchTitle(model)).toMatchObject({
      title: 'Un grenadier pousse',
      subtitle: 'Hizb 2\u00a0: 10 pages sur 11',
    });
    // The channels with their water, the whole island, the ring on the tree, the four beds traced.
    expect(gardenStage(model.garden)).toMatchObject({ count: 1, water: 2 });
    expect(homeFramingOf(model)).toBe('island');
    expect(homeRingOf(model)).toEqual({ shows: true, place: 'growth' });
    expect(
      (homePlanOf(model, model.growingPages?.read ?? null, true) ?? []).filter(Boolean),
    ).toHaveLength(4);
  });

  it('the first tree standing (D116): the second hizb finished today, the whole island still', async () => {
    const model = modelOf('first-tree');
    expect(model.hizb.completed).toBe(2);
    expect(model.layout).toBe('growing');
    expect(model.garden.lastUnlocked).toMatchObject({ id: 'tree-1', kind: 'pomegranate' });
    expect(gardenStage(model.garden)).toMatchObject({ count: 2, water: 2 });
    // It has a plant, so it is no longer a young garden; it has no bed, so the island is whole.
    expect(isYoungGarden(model)).toBe(false);
    expect(homeFramingOf(model)).toBe('island');
    // The first bed comes next, still traced in gold with the three others.
    expect(model.garden.nextElement?.element.id).toBe('bed-1');
    expect((await frenchTitle(model)).title).toBe('Un parterre se dessine');
    expect(
      (homePlanOf(model, model.growingPages?.read ?? null, true) ?? []).filter(Boolean),
    ).toHaveLength(4);
  });
});
