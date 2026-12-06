/**
 * « L'eau d'abord », the words, the sky and the side parts (owner's decision of 5 December 2026,
 * D112): the title while the first hizb is read, the young garden left without reading, the
 * « Premier jour » pill all day, and the sky that stays the hour's before the first plant.
 */
import { quranStructure } from '@/data/quran';
import { catalogForVariant, gardenVariant } from '@/domain/garden';
import { EMPTY_JOURNAL, recordPageRead, type ReadingJournal } from '@/domain/khatm';
import { addDays, parseLocalDate, type LocalDate } from '@/domain/shared/local-date';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';

import { buildHomeModel, type HomeReadyModel } from '../home-model';
import { homeTitleOf } from '../home-title';
import { homeLineOf } from '../sky-line';
import { isYoungDrought, isYoungGarden, skyIsGrey } from '../young-garden';

const TODAY = parseLocalDate('2026-12-05');
const RANGES = quranStructure.hizbPageRanges();

function lastPageOf(hizb: number): number {
  const range = RANGES.find((candidate) => candidate.hizb === hizb);
  if (range === undefined) throw new Error(`no hizb ${hizb}`);
  return range.lastPage;
}

/** Reads pages `from` to `to`, all on `day`. */
function read(journal: ReadingJournal, from: number, to: number, day: LocalDate): ReadingJournal {
  let next = journal;
  for (let page = from; page <= to; page += 1) next = recordPageRead(next, { page, date: day });
  return next;
}

/** The seed of these tests, and one whose garden is the reference variant (tree-1 a pomegranate). */
const SEED = 2026;
const POMEGRANATE_SEED = (() => {
  for (let seed = 0; seed < 64; seed += 1) {
    if (catalogForVariant(gardenVariant(1, seed))[1]?.kind === 'pomegranate') return seed;
  }
  throw new Error('no seed among the first 64 grows a pomegranate first');
})();

function modelOf(journal: ReadingJournal, userSeed = SEED): HomeReadyModel {
  return buildHomeModel({
    journal,
    settings: { dailyGoalPages: 5, userSeed, lastOpenedPage: null, pauses: [] },
    today: TODAY,
    hizbPageRanges: RANGES,
  });
}

/** The hizb 1 (and the next ones) read in one day, then `daysWithout` full days without reading. */
function youngAfter(hizbDone: number, daysWithout: number): HomeReadyModel {
  const lastDay = addDays(TODAY, -(daysWithout + 1));
  return modelOf(read(EMPTY_JOURNAL, 1, lastPageOf(hizbDone), lastDay));
}

/** `pages` pages of the first hizb, read today. */
function firstHizbToday(pages: number): HomeReadyModel {
  return modelOf(read(EMPTY_JOURNAL, 1, pages, TODAY));
}

async function translators(language: 'fr' | 'en' | 'ar', context?: 'female') {
  const i18n = await showLanguage(language);
  const home = i18n.getFixedT(language, 'home');
  const garden = i18n.getFixedT(language, 'garden');
  return {
    home: ((key: string, options?: Record<string, unknown>) =>
      home(key, { ...options, context })) as unknown as typeof home,
    garden,
    language,
  };
}

describe('the title while the first hizb is read (« L’eau avance », D112)', () => {
  it('says the water advances, with the exact count below, in French', async () => {
    const title = homeTitleOf(firstHizbToday(1), await translators('fr'));
    expect(title).toMatchObject({
      title: 'L’eau avance',
      subtitle: 'Hizb 1 : 1 page sur 11',
      kind: 'growing',
    });
    expect(homeTitleOf(firstHizbToday(5), await translators('fr')).subtitle).toBe(
      'Hizb 1 : 5 pages sur 11',
    );
  });

  it('in English, and in Arabic with the right plural of the count', async () => {
    const en = homeTitleOf(firstHizbToday(1), await translators('en'));
    expect(en.title).toBe('The water is spreading');
    expect(en.subtitle).toBe('Hizb 1: 1 page of 11');
    const ar = await translators('ar');
    expect(homeTitleOf(firstHizbToday(1), ar)).toMatchObject({
      title: 'الماء يمتدّ',
      subtitle: 'الحزب 1: صفحة واحدة من 11',
    });
    expect(homeTitleOf(firstHizbToday(2), ar).subtitle).toBe('الحزب 1: صفحتان من 11');
    expect(homeTitleOf(firstHizbToday(5), ar).subtitle).toBe('الحزب 1: 5 صفحات من 11');
  });

  it('is only for the first hizb: the next ones keep their own words', async () => {
    // The hizb after the water grows the first tree (D116). In the garden of the mockups it is
    // a pomegranate: « Un grenadier pousse ».
    const fr = await translators('fr');
    const twelve = read(EMPTY_JOURNAL, 1, 12, TODAY);
    const tree = homeTitleOf(modelOf(twelve, POMEGRANATE_SEED), fr);
    expect(tree.title).toBe('Un grenadier pousse');
    expect(tree.subtitle).toBe('Hizb 2 : 2 pages sur 11');
    // Every person's first tree is the one the garden draws, whatever the seed (D118; before, D9
    // started the cycle of species at a different tree for each person).
    expect(modelOf(twelve).garden.nextElement?.element).toMatchObject({
      id: 'tree-1',
      kind: 'pomegranate',
    });
    expect(homeTitleOf(modelOf(twelve), fr).title).toBe('Un grenadier pousse');
    // Then the first bed, then the paving.
    const bed = homeTitleOf(
      modelOf(read(EMPTY_JOURNAL, 1, lastPageOf(2) + 1, TODAY)),
      await translators('fr'),
    );
    expect(bed.title).toBe('Un parterre se dessine');
    const paving = homeTitleOf(
      modelOf(read(EMPTY_JOURNAL, 1, lastPageOf(3) + 1, TODAY)),
      await translators('fr'),
    );
    expect(paving.title).toBe('Le dallage se pose');
  });

  it('leaves « Les canaux se creusent » out of the title for good', async () => {
    for (const language of ['fr', 'en', 'ar'] as const) {
      const title = homeTitleOf(firstHizbToday(3), await translators(language)).title;
      expect(title.toLowerCase()).not.toMatch(/canaux|channels|القنوات/);
    }
  });
});

describe('the young garden: no plant yet (D112)', () => {
  it('has a plant from the first tree on, not before: hizb 1 is the water alone (D116)', () => {
    expect(isYoungGarden(modelOf(EMPTY_JOURNAL))).toBe(true);
    expect(isYoungGarden(youngAfter(1, 4))).toBe(true);
    // The first tree is finished with hizb 2: from then on something can wither.
    expect(isYoungGarden(youngAfter(2, 4))).toBe(false);
    expect(isYoungGarden(youngAfter(3, 4))).toBe(false);
  });

  it('is told apart from the drought of a garden that has plants', () => {
    // Four days without reading after the first hizb: the layout is the thirsty one (the rule of
    // the domain does not change), but nothing can wither.
    const young = youngAfter(1, 4);
    expect(young.layout).toBe('thirsty');
    expect(isYoungDrought(young)).toBe(true);
    expect(skyIsGrey(young)).toBe(false);
    // A tree alone is a plant, as a bed is: hizb 2 and hizb 3 are both a garden that thirsts.
    for (const done of [2, 3]) {
      const planted = youngAfter(done, 4);
      expect(planted.layout).toBe('thirsty');
      expect(isYoungDrought(planted)).toBe(false);
      expect(skyIsGrey(planted)).toBe(true);
    }
  });

  it.each([3, 6, 10])('keeps the hour’s sky after %i days without reading', (days) => {
    const young = youngAfter(1, days);
    expect(young.layout).toBe('thirsty');
    expect(skyIsGrey(young)).toBe(false);
  });

  it('never marks a garden that is not thirsty', () => {
    expect(isYoungDrought(modelOf(EMPTY_JOURNAL))).toBe(false);
    expect(isYoungDrought(firstHizbToday(3))).toBe(false);
    expect(skyIsGrey(firstHizbToday(3))).toBe(false);
  });

  it('says « L’eau t’attend », then the validated effort, with no count of days nor streak', async () => {
    const title = homeTitleOf(youngAfter(1, 4), await translators('fr'));
    expect(title).toEqual({
      title: 'L’eau t’attend',
      subtitle: 'Une page suffit pour que l’eau revienne',
      streak: null,
      kind: 'waiting',
    });
  });

  it('in English and in Arabic, to a man and to a woman', async () => {
    const en = homeTitleOf(youngAfter(1, 4), await translators('en'));
    expect(en.title).toBe('The water is waiting');
    expect(en.subtitle).toBe('One page is enough to bring the water back');
    expect(homeTitleOf(youngAfter(1, 4), await translators('ar')).title).toBe('الماء ينتظرك');
    expect(homeTitleOf(youngAfter(1, 4), await translators('ar', 'female')).title).toBe(
      'الماء ينتظركِ',
    );
  });

  it('says it the same at every stage of the dry spell, while the garden has no plant', async () => {
    for (const [done, days] of [
      [1, 3],
      [1, 6],
      [1, 10],
    ] as const) {
      const title = homeTitleOf(youngAfter(done, days), await translators('fr'));
      expect(title.kind).toBe('waiting');
    }
    // With its first tree (hizb 2, D116) the garden thirsts as any garden does.
    expect(homeTitleOf(youngAfter(2, 4), await translators('fr'))).toMatchObject({
      title: 'Ton jardin a soif',
      kind: 'thirsty',
    });
  });

  it('keeps the drought of a garden that has a plant exactly as it was', async () => {
    const title = homeTitleOf(youngAfter(3, 4), await translators('fr'));
    expect(title).toEqual({
      title: 'Ton jardin a soif',
      subtitle: 'Une page suffit pour que l’eau revienne',
      streak: null,
      kind: 'thirsty',
    });
  });

  it('never writes a day count above the title: the line is the sun or the date', () => {
    const young = youngAfter(1, 4);
    const facts = {
      layout: young.layout,
      daysWithoutReading: young.drought?.daysWithoutReading ?? null,
      isYoungGarden: isYoungDrought(young),
    };
    expect(homeLineOf(facts, null)).toEqual({ kind: 'date' });
    const sunset = { kind: 'sunset-soon', minutes: 36 } as const;
    expect(homeLineOf(facts, sunset)).toEqual({ kind: 'sun', notice: sunset });
    // A garden with a plant keeps its day count.
    const planted = youngAfter(3, 4);
    expect(
      homeLineOf(
        {
          layout: planted.layout,
          daysWithoutReading: planted.drought?.daysWithoutReading ?? null,
          isYoungGarden: isYoungDrought(planted),
        },
        null,
      ),
    ).toEqual({ kind: 'drought', days: 4 });
  });
});

describe('the « Premier jour » pill, all day (D112)', () => {
  it('is dark before the first page: the sign of water is not lit yet', async () => {
    const title = homeTitleOf(modelOf(EMPTY_JOURNAL), await translators('fr'));
    expect(title.kind).toBe('firstDay');
    expect(title.streak).toEqual({ kind: 'firstDay', isLit: false });
  });

  it('stays after the first page and after the goal, and lights its sign of water', async () => {
    const fr = await translators('fr');
    for (const pages of [1, 5, 11]) {
      const title = homeTitleOf(firstHizbToday(pages), fr);
      expect(title.streak).toEqual({ kind: 'firstDay', isLit: true });
    }
  });

  it('never writes « 1 jour de suite »: it is « Premier jour » on the first day, nothing on the next morning', async () => {
    const fr = await translators('fr');
    // Read yesterday only: the streak is 1, and it is not the first day any more.
    const nextMorning = modelOf(read(EMPTY_JOURNAL, 1, 5, addDays(TODAY, -1)));
    expect(nextMorning.streakDays).toBe(1);
    expect(homeTitleOf(nextMorning, fr).streak).toBeNull();
    // A person back after a break, reading again today: a streak of 1, no « Premier jour » either.
    const back = modelOf(read(read(EMPTY_JOURNAL, 1, 5, addDays(TODAY, -9)), 6, 8, TODAY));
    expect(back.streakDays).toBe(1);
    expect(homeTitleOf(back, fr).streak).toBeNull();
  });

  it('writes the days in a row from two days', async () => {
    const fr = await translators('fr');
    const second = modelOf(read(read(EMPTY_JOURNAL, 1, 5, addDays(TODAY, -1)), 6, 8, TODAY));
    expect(second.streakDays).toBe(2);
    expect(homeTitleOf(second, fr).streak).toEqual({ kind: 'days', days: 2 });
    const seventh = modelOf(
      [6, 5, 4, 3, 2, 1, 0].reduce(
        (journal, ago, index) => read(journal, 1 + index * 5, 5 + index * 5, addDays(TODAY, -ago)),
        EMPTY_JOURNAL,
      ),
    );
    expect(homeTitleOf(seventh, fr).streak).toEqual({ kind: 'days', days: 7 });
  });

  it('never has a streak of one in any title', async () => {
    const fr = await translators('fr');
    const models = [
      modelOf(EMPTY_JOURNAL),
      firstHizbToday(1),
      modelOf(read(EMPTY_JOURNAL, 1, 5, addDays(TODAY, -1))),
      youngAfter(1, 4),
    ];
    for (const model of models) {
      const { streak } = homeTitleOf(model, fr);
      expect(streak === null || streak.kind === 'firstDay' || streak.days >= 2).toBe(true);
    }
  });
});

describe('isFirstReadingDay: the model knows the first day', () => {
  it('is true before any page and on the day of the first pages, false from the next day', () => {
    expect(modelOf(EMPTY_JOURNAL).isFirstReadingDay).toBe(true);
    expect(firstHizbToday(3).isFirstReadingDay).toBe(true);
    expect(modelOf(read(EMPTY_JOURNAL, 1, 3, addDays(TODAY, -1))).isFirstReadingDay).toBe(false);
    expect(youngAfter(1, 4).isFirstReadingDay).toBe(false);
  });
});
