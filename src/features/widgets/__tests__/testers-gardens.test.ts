/**
 * The gardens of the testers when the order of the first elements changed (D116): a garden is
 * worked out from the finished hizb, so nothing stored has to be converted. A garden with 2, 3 or 4
 * finished hizb changes once (the paving or the second bed leaves, the first tree comes); from 5 on
 * it has the same elements as before. Nothing may break for any of them: the garden, its pictures,
 * the sheet of an arrival, the widgets.
 */
import { quranStructure } from '@/data/quran';
import { GARDEN_CATALOG } from '@/domain/garden';
import { EMPTY_JOURNAL, recordPageRead, type ReadingJournal } from '@/domain/khatm';
import { addDays, parseLocalDate } from '@/domain/shared/local-date';
import { LEVEL_1_ART } from '@/features/garden';
import { baseName, gardenPicture, waterName } from '@/features/garden/garden-picture';
import { buildHomeModel, newArrival, type HomeModelInput } from '@/features/home';
import { getTranslator, initI18n, type AppLanguage } from '@/i18n';

import { buildWidgetSnapshot, firstWaterPagesOf, type WidgetTranslate } from '../widget-snapshot';
import { pictureCopies } from '../widget-writer';

const TODAY = parseLocalDate('2026-12-06');
const RANGES = quranStructure.hizbPageRanges();
const PARIS = { latitude: 48.85, longitude: 2.35 };
const NOW = new Date('2026-12-06T12:00:00Z');

/** The elements a garden of 1 to 5 finished hizb had before D116. */
const BEFORE = ['channels', 'paving', 'bed-1', 'bed-2', 'tree-1'];

beforeAll(() => initI18n('fr'));

function translateIn(language: AppLanguage): WidgetTranslate {
  return (namespace, key, options = {}) =>
    String(getTranslator(language, namespace)(key, options as Record<string, string>));
}

/** A journal as a tester's phone holds it: `hizb` hizb read, five pages a day, the last today. */
function journalOf(hizb: number): ReadingJournal {
  const last = RANGES.find((range) => range.hizb === hizb)?.lastPage ?? 0;
  let journal = EMPTY_JOURNAL;
  for (let page = 1; page <= last; page += 1) {
    journal = recordPageRead(journal, {
      page,
      date: addDays(TODAY, -Math.floor((last - page) / 5)),
    });
  }
  return journal;
}

function inputOf(hizb: number): HomeModelInput {
  return {
    journal: journalOf(hizb),
    settings: { dailyGoalPages: 5, userSeed: 2026, lastOpenedPage: null, pauses: [] },
    today: TODAY,
    hizbPageRanges: RANGES,
  };
}

describe.each([1, 2, 3, 4, 5, 6, 8, 24])('a tester’s garden of %i finished hizb', (hizb) => {
  const model = buildHomeModel(inputOf(hizb));
  if (model.status !== 'ready') throw new Error('the journal of a tester reads');
  const ids = model.garden.visibleElements.map((element) => element.id);

  it('is the garden of the new order, worked out from the same journal', () => {
    expect(model.hizb.completed).toBe(hizb);
    expect(ids).toEqual(GARDEN_CATALOG.slice(0, hizb).map((element) => element.id));
  });

  it('keeps every element it had, except at 2, 3 and 4 hizb, where it changes once', () => {
    const before = [...BEFORE.slice(0, hizb)].sort();
    const kept = hizb > 5 || [...ids.slice(0, 5)].sort().join() === before.join();
    expect(kept).toBe(![2, 3, 4].includes(hizb));
    if (hizb >= 2) expect(ids).toContain('tree-1');
  });

  it('has its pictures, and the sprite of what grows next', () => {
    const picture = gardenPicture(model.garden);
    if (picture === null) throw new Error('the set has the pictures of this garden');
    expect(picture.stage.count).toBe(hizb);
    expect(LEVEL_1_ART.base(baseName(picture.stage))).toBeDefined();
    const water = waterName(picture.stage);
    // Read today: the water flows, and its picture lies over the dry garden.
    expect(water).not.toBeNull();
    expect(LEVEL_1_ART.water(water ?? '')).toBeDefined();
    // What grows next (the tree at hizb 2, the bed at 3, the paving at 4, the second bed at 5…)
    // has its sprite for the picture fallback, cut from the new pictures.
    expect(LEVEL_1_ART.sprite(hizb + 1)).toBeDefined();
  });

  it('shows no sheet of arrival for the elements it gains by the update', () => {
    // The sheet compares the garden with the one seen before in the same session: opening the
    // app after the update, nothing was seen before.
    expect(newArrival(null, model.garden)).toBeNull();
  });

  it('gives the widgets pictures the art has, under names of the new set', async () => {
    const snapshot = buildWidgetSnapshot({
      home: inputOf(hizb),
      now: NOW,
      place: PARIS,
      language: 'fr',
      gender: null,
      translate: translateIn('fr'),
      art: {
        key: LEVEL_1_ART.key,
        images: LEVEL_1_ART.images,
        hasFirstWater: (pages) => LEVEL_1_ART.firstWater?.(pages) !== undefined,
      },
    });
    expect(snapshot.pictures.length).toBeGreaterThan(0);
    for (const picture of snapshot.pictures) {
      expect(LEVEL_1_ART.base(picture.base)).toBeDefined();
      if (picture.water !== null && firstWaterPagesOf(picture.water) === null) {
        expect(LEVEL_1_ART.water(picture.water)).toBeDefined();
      }
      expect(picture.baseFile.startsWith(`${LEVEL_1_ART.key}-`)).toBe(true);
    }
    // Every file the snapshot names can be copied: none is missing from the app.
    const copies = await pictureCopies(snapshot, LEVEL_1_ART, async () => 'file:///bundle/p.webp');
    expect(copies).not.toBeNull();
    // Today's picture is the garden of the new order.
    const today = snapshot.pictures.find((picture) => picture.name === snapshot.days[0]?.picture);
    expect(today?.base).toBe(`h${String(hizb).padStart(2, '0')}-f0`);
  });
});
