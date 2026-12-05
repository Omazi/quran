import { quranStructure } from '@/data/quran';
import { forecastGardenWithoutReading } from '@/domain/garden';
import { EMPTY_JOURNAL, recordPageRead, type ReadingJournal } from '@/domain/khatm';
import { addDays, parseLocalDate } from '@/domain/shared/local-date';
import { SHIPPED_GARDEN_IMAGES_FOR_TESTS } from '../test-support/garden-images-for-tests';
import { LEVEL_1_ART } from '@/features/garden';
import { buildHomeModel, gardenSourceOf, type HomeModelInput } from '@/features/home';
import {
  buildReadingHistory,
  type ReadingHistoryName,
} from '@/features/home/dev-preview/reading-histories';
import { getTranslator, initI18n, type AppLanguage } from '@/i18n';

import { WIDGET_FORECAST_DAYS, WIDGET_SKY_HOURS, WIDGET_SNAPSHOT_SCHEMA } from '../config';
import { buildWidgetSnapshot, type WidgetTranslate } from '../widget-snapshot';

const TODAY = parseLocalDate('2026-11-24');
const RANGES = quranStructure.hizbPageRanges();
const PARIS = { latitude: 48.85, longitude: 2.35 };
/** 13:00 in Paris that day. */
const NOW = new Date('2026-11-24T12:00:00Z');

beforeAll(() => initI18n('fr'));

function translateIn(language: AppLanguage): WidgetTranslate {
  return (namespace, key, options = {}) =>
    String(getTranslator(language, namespace)(key, options as Record<string, string>));
}

function inputOf(name: ReadingHistoryName): HomeModelInput {
  return { ...buildReadingHistory(name, TODAY, RANGES), today: TODAY, hizbPageRanges: RANGES };
}

function snapshotOf(
  home: HomeModelInput,
  { language = 'fr', gender = null }: { language?: AppLanguage; gender?: 'female' | null } = {},
) {
  return buildWidgetSnapshot({
    home,
    now: NOW,
    place: PARIS,
    language,
    gender,
    translate: translateIn(language),
    art: { key: 'level-1', images: SHIPPED_GARDEN_IMAGES_FOR_TESTS },
  });
}

describe('buildWidgetSnapshot: what « Mon jardin » reads', () => {
  it('today and the 21 days after, in order, with the hour of each sky for as long', () => {
    const snapshot = snapshotOf(inputOf('thriving'));
    expect(snapshot.schema).toBe(WIDGET_SNAPSHOT_SCHEMA);
    expect(snapshot.writtenAt).toBe(NOW.toISOString());
    expect(snapshot.days).toHaveLength(WIDGET_FORECAST_DAYS + 1);
    expect(snapshot.days.map((day) => day.date)).toEqual(
      Array.from({ length: WIDGET_FORECAST_DAYS + 1 }, (_, index) => addDays(TODAY, index)),
    );
    expect(snapshot.sky).toHaveLength(WIDGET_SKY_HOURS);
    expect(snapshot.sky[0]?.at).toBe(NOW.getTime() / 1000);
    expect(snapshot.sky[1]!.at - snapshot.sky[0]!.at).toBe(3600);
    expect(snapshot.homeLink).toBe('quranapp://?source=widget');
  });

  it('today is the home screen: the same pages, the same streak, the same page to resume', () => {
    const home = inputOf('thriving');
    const model = buildHomeModel(home);
    const [today] = snapshotOf(home).days;
    expect(today?.pagesRead).toBe(model.today.pagesRead);
    expect(today?.goalPages).toBe(model.today.goalPages);
    expect(today?.readLink).toBe(`quranapp://reader/${model.reading.nextPage}?source=widget`);
    expect(today?.text.top).toBe(`${model.streakDays} jours de suite`);
    // The button's name is the home's, « Reprendre page N » (owner, 4 December 2026).
    expect(today?.text.action).toBe(`Reprendre page ${model.reading.nextPage}`);
  });

  it('every coming day is the garden module’s own forecast, never a rule of its own', () => {
    const home = inputOf('thriving');
    const forecast = forecastGardenWithoutReading(gardenSourceOf(home).gardenInput, 21);
    const days = snapshotOf(home).days.slice(1);
    days.forEach((day, index) => {
      const state = forecast[index]!.state;
      expect(day.pagesRead).toBe(0);
      if (state.phase === 'dead') expect(day.kind).toBe('dead');
      if (day.kind === 'dry') expect(['thirsty', 'wilting', 'dying']).toContain(state.phase);
      if (day.kind === 'dry' || day.kind === 'dead') {
        expect(day.text.top).toBe(
          `${state.missedDaysInARow} jour${state.missedDaysInARow > 1 ? 's' : ''} sans eau`,
        );
      }
    });
  });

  it('left alone, the garden dries day after day until the dead earth, then stays dead', () => {
    const kinds = snapshotOf(inputOf('thriving')).days.map((day) => day.kind);
    const firstDry = kinds.indexOf('dry');
    const firstDead = kinds.indexOf('dead');
    expect(firstDry).toBeGreaterThan(0);
    expect(firstDead).toBeGreaterThan(firstDry);
    expect(kinds.slice(firstDead).every((kind) => kind === 'dead')).toBe(true);
    // The drought's skies: pale while it dries, ash on the dead earth.
    const days = snapshotOf(inputOf('thriving')).days;
    expect(days[firstDry]?.sky).toBe('thirst');
    expect(days[firstDead]?.sky).toBe('ash');
    expect(days[0]?.sky).toBe('hour');
  });

  it('a drought today says its days without water and keeps « Reprendre page N » (mockup, renders/18)', () => {
    const [today] = snapshotOf(inputOf('thirsty')).days;
    expect(today?.kind).toBe('dry');
    expect(today?.text.top).toMatch(/^\d+ jours sans eau$/);
    expect(today?.text.caption).toBe(today?.text.top);
    expect(today?.text.action).toMatch(/^Reprendre page \d+$/);
    expect(today?.text.lockDetail).toBe(today?.text.pages);
    expect(today?.text.standbyUnit).toBe('sans eau');
  });

  it('the dead earth is told the same way, under the ash sky', () => {
    const [today] = snapshotOf(inputOf('dead')).days;
    expect(today?.kind).toBe('dead');
    expect(today?.sky).toBe('ash');
    expect(today?.text.top).toMatch(/jours sans eau$/);
  });

  it('nothing read yet: « Premier jour », « Commencer », the bare earth and its plan', () => {
    const [today] = snapshotOf(inputOf('bare-earth')).days;
    expect(today?.kind).toBe('start');
    expect(today?.isBare).toBe(true);
    expect(today?.text.top).toBe('Premier jour');
    expect(today?.text.pages).toBe('0 page sur 5');
    expect(today?.text.action).toBe('Commencer page 1');
    expect(today?.text.note).toBe('Ta première page fait couler l’eau.');
  });

  it('the goal reached: « Objectif atteint », and still « Reprendre page N »', () => {
    const home = inputOf('thriving');
    const model = buildHomeModel(home);
    let journal: ReadingJournal = home.journal;
    for (let page = model.reading.nextPage; journal.length < home.journal.length + 5; page += 1) {
      journal = recordPageRead(journal, { page, date: TODAY });
    }
    const [today] = snapshotOf({ ...home, journal }).days;
    expect(today?.kind).toBe('done');
    expect(today?.text.gauge).toBe('Objectif atteint');
    expect(today?.text.caption).toBe('Objectif atteint');
    expect(today?.text.action).toMatch(/^Reprendre page \d+$/);
    // Tomorrow the gauge starts again from zero.
    expect(snapshotOf({ ...home, journal }).days[1]?.pagesRead).toBe(0);
  });

  it('a pause: « En pause », and no count of dry days', () => {
    const home = inputOf('thriving');
    const paused = {
      ...home,
      settings: { ...home.settings, pauses: [{ from: TODAY, to: addDays(TODAY, 30) }] },
    };
    const days = snapshotOf(paused).days;
    expect(days.slice(1).every((day) => day.kind === 'paused')).toBe(true);
    expect(days[3]?.text.top).toBe('En pause');
  });

  it('names a picture for each day, and lists each picture once', () => {
    const snapshot = snapshotOf(inputOf('thriving'));
    const names = snapshot.pictures.map((picture) => picture.name);
    expect(new Set(names).size).toBe(names.length);
    for (const day of snapshot.days) {
      expect(day.picture).not.toBeNull();
      expect(names).toContain(day.picture);
    }
    expect(snapshot.pictures[0]?.baseFile).toMatch(/^level-1-base-h\d\d-f\d\.webp$/);
    // A handful of views, never one per day (recommandation.md, section 5).
    expect(names.length).toBeLessThanOrEqual(12);
  });

  it('the first water: the bare earth with what its pages draw over it, in the water’s place (D111)', () => {
    // Two pages of the first hizb read today: the basin is full, the water has entered the arms.
    const home = inputOf('first-pages');
    const snapshot = buildWidgetSnapshot({
      home,
      now: NOW,
      place: PARIS,
      language: 'fr',
      gender: null,
      translate: translateIn('fr'),
      art: {
        key: 'level-1',
        images: SHIPPED_GARDEN_IMAGES_FOR_TESTS,
        hasFirstWater: (pages) => pages >= 1 && pages <= 10,
      },
    });
    const today = snapshot.pictures.find((picture) => picture.name === snapshot.days[0]?.picture);
    expect(today).toMatchObject({
      name: 'level-1-first-water-p02',
      base: 'h00-f0',
      baseFile: 'level-1-base-h00-f0.webp',
      water: 'first-water-p02',
      waterFile: 'level-1-first-water-p02.webp',
    });
    // An art without those pictures keeps the bare earth alone, as before.
    const [plain] = snapshotOf(home).pictures;
    expect(plain).toMatchObject({ base: 'h00-f0', water: null, waterFile: null });
  });

  it('no picture when the garden’s art lacks it: the widget then shows the sky alone', () => {
    const snapshot = buildWidgetSnapshot({
      home: inputOf('thriving'),
      now: NOW,
      place: PARIS,
      language: 'fr',
      gender: null,
      translate: translateIn('fr'),
      art: { key: 'level-1', images: { base: new Set(), water: new Set() } },
    });
    expect(snapshot.pictures).toEqual([]);
    expect(snapshot.days.every((day) => day.picture === null)).toBe(true);
  });

  it('writes the texts in Arabic, for a woman when she said so', () => {
    const snapshot = snapshotOf(inputOf('thriving'), { language: 'ar', gender: 'female' });
    expect(snapshot.language).toBe('ar');
    // Not a verb to a woman or a man: « متابعة من الصفحة N » names the action.
    expect(snapshot.days[0]?.text.action).toMatch(/^متابعة من الصفحة \d+$/);
    const bare = snapshotOf(inputOf('bare-earth'), { language: 'ar', gender: 'female' });
    expect(bare.days[0]?.text.action).toBe('ابدئي من الصفحة 1');
    const dry = snapshotOf(inputOf('thirsty'), { language: 'ar' }).days[0];
    expect(dry?.text.top).toMatch(/بلا ماء$/);
  });

  it('a journal that cannot be read throws: the app keeps the last good snapshot', () => {
    const home = inputOf('thriving');
    expect(() =>
      snapshotOf({ ...home, settings: { ...home.settings, dailyGoalPages: 0 } }),
    ).toThrow();
  });

  it('survives JSON as it is: the widget reads exactly what was built', () => {
    const snapshot = snapshotOf({ ...inputOf('thriving'), journal: EMPTY_JOURNAL });
    expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot);
  });
});

describe('« Mon jardin » for a garden with no plant yet (owner, 5 December 2026, D115)', () => {
  // The young garden left: hizb 1 finished, then four days without reading. Over the 21 days of
  // the snapshot the garden module dries it to its death: nothing of it is told as a drought.
  it('never counts days without water nor greys the sky: the young garden waits for water', () => {
    const snapshot = snapshotOf(inputOf('young-left'));
    const home = inputOf('young-left');
    const forecast = forecastGardenWithoutReading(gardenSourceOf(home).gardenInput, 21);
    // The rule is the garden module's: it does dry, and die.
    expect(forecast.some(({ state }) => state.phase === 'dead')).toBe(true);
    for (const day of snapshot.days) {
      expect(day.kind).toBe('growing');
      expect(day.sky).toBe('hour');
      expect(`${day.text.top} ${day.text.caption} ${day.text.label}`).not.toMatch(/sans eau/);
      expect(day.text.note).toBe('L’eau t’attend');
      expect(day.text.action).toMatch(/^Reprendre page \d+$/);
    }
  });

  it('shows its ground whole, its bed dry, never the dead earth', () => {
    const snapshot = snapshotOf(inputOf('young-left'));
    for (const day of snapshot.days) {
      const picture = snapshot.pictures.find((candidate) => candidate.name === day.picture);
      expect(picture?.base).toMatch(/^h01-f\d$/);
      expect(picture?.water).toBeNull();
    }
  });

  it('agrees with a woman in Arabic', () => {
    const [today] = snapshotOf(inputOf('young-left'), { language: 'ar', gender: 'female' }).days;
    expect(today?.text.note).toBe('الماء ينتظركِ');
  });

  it('keeps the drought of a garden that has a plant', () => {
    const [today] = snapshotOf(inputOf('thirsty')).days;
    expect(today?.kind).toBe('dry');
  });
});

describe('the pictures of a garden drawn again (D116)', () => {
  const filesOf = (key: string): string[] => {
    const snapshot = buildWidgetSnapshot({
      home: inputOf('thriving'),
      now: NOW,
      place: PARIS,
      language: 'fr',
      gender: null,
      translate: translateIn('fr'),
      art: { key, images: SHIPPED_GARDEN_IMAGES_FOR_TESTS },
    });
    return snapshot.pictures.flatMap((picture) =>
      picture.waterFile === null ? [picture.baseFile] : [picture.baseFile, picture.waterFile],
    );
  };

  it('never share a file name with the pictures they replace', () => {
    // The App Group keeps a picture under its name and never copies over it (a name is a
    // picture): after an update that redraws the garden, the old pictures of the same stages
    // would stay in the widgets. The art's key names its set, and every file name starts with it.
    const before = filesOf('level-1-0a1b2c3d');
    const after = filesOf('level-1-4e5f6a7b');
    expect(before.length).toBeGreaterThan(0);
    expect(after).toHaveLength(before.length);
    expect(before.every((file) => file.startsWith('level-1-0a1b2c3d-'))).toBe(true);
    expect(after.every((file) => file.startsWith('level-1-4e5f6a7b-'))).toBe(true);
    expect(after.filter((file) => before.includes(file))).toEqual([]);
  });

  it('are named by the art the app ships: its level and the set of its pictures', () => {
    const files = filesOf(LEVEL_1_ART.key);
    expect(LEVEL_1_ART.key).toMatch(/^level-1-[0-9a-f]{8}$/);
    expect(files.every((file) => file.startsWith(`${LEVEL_1_ART.key}-`))).toBe(true);
    // Names the App Group accepts: letters, digits and dashes, one extension.
    expect(files.every((file) => /^[A-Za-z0-9][A-Za-z0-9-]*\.webp$/.test(file))).toBe(true);
  });
});
