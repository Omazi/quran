/**
 * The finishing touches of « premier contact » (D115): what VoiceOver says of the garden while the
 * first hizb is read, the « Premier jour » pill that lights with the drop of « La première eau »,
 * and the beginner whose garden had no plant when it ran out of water for fourteen days.
 */
import { quranStructure } from '@/data/quran';
import { EMPTY_JOURNAL, recordPageRead, type ReadingJournal } from '@/domain/khatm';
import { addDays, parseLocalDate, type LocalDate } from '@/domain/shared/local-date';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';

import {
  beforeFirstDrop,
  homePlanOf,
  homeRingOf,
  homeSceneLabelOf,
  homeFramingOf,
} from '../home-garden';
import { buildHomeModel, type HomeReadyModel } from '../home-model';
import { homeTitleOf } from '../home-title';
import { homeLineOf } from '../sky-line';
import { isYoungDrought, skyIsGrey } from '../young-garden';

const TODAY = parseLocalDate('2026-12-05');
const RANGES = quranStructure.hizbPageRanges();

function lastPageOf(hizb: number): number {
  const range = RANGES.find((candidate) => candidate.hizb === hizb);
  if (range === undefined) throw new Error(`no hizb ${hizb}`);
  return range.lastPage;
}

function read(journal: ReadingJournal, from: number, to: number, day: LocalDate): ReadingJournal {
  let next = journal;
  for (let page = from; page <= to; page += 1) next = recordPageRead(next, { page, date: day });
  return next;
}

function modelOf(journal: ReadingJournal, today: LocalDate = TODAY): HomeReadyModel {
  return buildHomeModel({
    journal,
    settings: { dailyGoalPages: 5, userSeed: 2026, lastOpenedPage: null, pauses: [] },
    today,
    hizbPageRanges: RANGES,
  });
}

/** `pages` pages of the first hizb, read today. */
function firstHizbToday(pages: number): HomeReadyModel {
  return modelOf(read(EMPTY_JOURNAL, 1, pages, TODAY));
}

/** The hizb 1 (and the next ones) read in one day, then `daysWithout` full days without reading. */
function leftAfter(hizbDone: number, daysWithout: number): HomeReadyModel {
  return modelOf(read(EMPTY_JOURNAL, 1, lastPageOf(hizbDone), addDays(TODAY, -(daysWithout + 1))));
}

async function translators(language: 'fr' | 'en' | 'ar') {
  const i18n = await showLanguage(language);
  return {
    home: i18n.getFixedT(language, 'home'),
    garden: i18n.getFixedT(language, 'garden'),
    language,
  };
}

describe('VoiceOver during the first hizb: the water and the pages, not a bare earth', () => {
  it('says the young garden, its water spreading and the pages of hizb 1, in the screen’s words', async () => {
    const t = await translators('fr');
    expect(homeSceneLabelOf(firstHizbToday(3), 3, t)).toBe(
      'Jeune jardin, l’eau avance, 3 pages sur 11 du hizb 1',
    );
    expect(homeSceneLabelOf(firstHizbToday(1), 1, t)).toBe(
      'Jeune jardin, l’eau avance, 1 page sur 11 du hizb 1',
    );
  });

  it('in English, and in Arabic with the plural of the count', async () => {
    const en = await translators('en');
    expect(homeSceneLabelOf(firstHizbToday(3), 3, en)).toBe(
      'Young garden, the water is spreading, 3 pages of 11 of hizb 1',
    );
    const ar = await translators('ar');
    expect(homeSceneLabelOf(firstHizbToday(1), 1, ar)).toBe(
      'حديقة ناشئة، الماء يمتدّ، صفحة واحدة من 11 من الحزب 1',
    );
    expect(homeSceneLabelOf(firstHizbToday(2), 2, ar)).toBe(
      'حديقة ناشئة، الماء يمتدّ، صفحتان من 11 من الحزب 1',
    );
    expect(homeSceneLabelOf(firstHizbToday(3), 3, ar)).toBe(
      'حديقة ناشئة، الماء يمتدّ، 3 صفحات من 11 من الحزب 1',
    );
  });

  it('counts the pages shown: until the drop of the first page lands, the bare earth', async () => {
    const t = await translators('fr');
    expect(homeSceneLabelOf(firstHizbToday(1), 0, t)).toBe('Terre nue, aucun hizb terminé');
    expect(homeSceneLabelOf(firstHizbToday(4), 3, t)).toBe(
      'Jeune jardin, l’eau avance, 3 pages sur 11 du hizb 1',
    );
    expect(homeSceneLabelOf(modelOf(EMPTY_JOURNAL), 0, t)).toBe('Terre nue, aucun hizb terminé');
  });

  it('leaves every other garden as the garden module names it', async () => {
    const t = await translators('fr');
    expect(homeSceneLabelOf(firstHizbToday(11), 11, t)).toBe('Jardin, 1 hizb sur 60, l’eau coule');
    expect(homeSceneLabelOf(leftAfter(1, 4), null, t)).toBe(
      'Jeune jardin, 1 hizb sur 60, l’eau est à sec',
    );
    expect(homeSceneLabelOf(leftAfter(3, 4), null, t)).toMatch(/^Jardin assoiffé, 3 hizb sur 60/);
  });
});

describe('the « Premier jour » pill lights with the drop of « La première eau »', () => {
  it('stays unlit while the drop of the very first page has not landed', () => {
    const counted = firstHizbToday(1);
    expect(counted.isFirstReadingDay).toBe(true);
    expect(counted.streakDays).toBe(1);
    const waiting = beforeFirstDrop(counted, 0);
    expect(waiting.streakDays).toBe(0);
  });

  it('lights once it has landed', () => {
    const counted = firstHizbToday(1);
    expect(beforeFirstDrop(counted, 1)).toBe(counted);
  });

  it('says « Premier jour », unlit, then lit, in the title the screen reads', async () => {
    const t = await translators('fr');
    const counted = firstHizbToday(1);
    expect(homeTitleOf(beforeFirstDrop(counted, 0), t, { growingRead: 0 }).streak).toEqual({
      kind: 'firstDay',
      isLit: false,
    });
    expect(homeTitleOf(beforeFirstDrop(counted, 1), t, { growingRead: 1 }).streak).toEqual({
      kind: 'firstDay',
      isLit: true,
    });
  });

  it('shows no pill the morning of the second day, before reading (owner, 5 December 2026)', async () => {
    const t = await translators('fr');
    const yesterday = addDays(TODAY, -1);
    const morning = modelOf(read(EMPTY_JOURNAL, 1, 3, yesterday));
    expect(morning.isFirstReadingDay).toBe(false);
    expect(homeTitleOf(morning, t).streak).toBeNull();
    // Read again that day: two days in a row.
    const read2 = modelOf(read(read(EMPTY_JOURNAL, 1, 3, yesterday), 4, 4, TODAY));
    expect(homeTitleOf(read2, t).streak).toEqual({ kind: 'days', days: 2 });
  });
});

describe('a beginner with no plant whose garden went fourteen days without water', () => {
  // Since D116 the first tree comes with hizb 2: the garden with no plant has its water only.
  it.each([14, 20, 40])(
    'is shown the young garden waiting for water, not the dead earth (%i days)',
    (days) => {
      const model = leftAfter(1, days);
      // The garden module's rule is unchanged: the garden is dead.
      expect(model.garden.phase).toBe('dead');
      expect(model.notice).toBe('dead');
      // The screen is the young garden's: the living garden, waiting.
      expect(model.layout).toBe('thirsty');
      expect(isYoungDrought(model)).toBe(true);
      expect(skyIsGrey(model)).toBe(false);
      expect(homeRingOf(model)).toEqual({ shows: true, place: 'centre' });
      expect(homePlanOf(model, null, true)).not.toBeNull();
      expect(homeFramingOf(model)).toBe('island');
    },
  );

  it('says « L’eau t’attend », no count of days, and the young garden to VoiceOver', async () => {
    const t = await translators('fr');
    const model = leftAfter(1, 20);
    expect(homeTitleOf(model, t)).toMatchObject({
      title: 'L’eau t’attend',
      subtitle: 'Une page suffit pour que l’eau revienne',
      streak: null,
      kind: 'waiting',
    });
    const line = homeLineOf(
      {
        layout: model.layout,
        daysWithoutReading: model.drought?.daysWithoutReading ?? null,
        isYoungGarden: isYoungDrought(model),
      },
      null,
    );
    expect(line).toEqual({ kind: 'date' });
    expect(homeSceneLabelOf(model, null, t)).toBe('Jeune jardin, 1 hizb sur 60, l’eau est à sec');
  });

  it.each([2, 3])('keeps the dead earth for a garden that had a plant (hizb %i)', (done) => {
    // Hizb 2: the first tree stood (D116). Hizb 3: its bed too.
    const model = leftAfter(done, 14);
    expect(model.garden.phase).toBe('dead');
    expect(model.layout).toBe('dead');
    expect(isYoungDrought(model)).toBe(false);
  });
});
