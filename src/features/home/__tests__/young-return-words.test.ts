/**
 * The young garden that had gone dry, once a page is read again (D119): from six days without
 * reading, the garden module names it `revived`. It has no plant: nothing withered, so nothing
 * was « ranimé ». VoiceOver names it as the young garden it is, with the
 * water that runs again (`scene.label.young`), in the three languages. A garden that had a plant
 * keeps « Jardin ranimé », which is true of it.
 */
import { quranStructure } from '@/data/quran';
import { EMPTY_JOURNAL, recordPageRead, type ReadingJournal } from '@/domain/khatm';
import { addDays, parseLocalDate, type LocalDate } from '@/domain/shared/local-date';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';

import { homeSceneLabelOf } from '../home-garden';
import { buildHomeModel, type HomeReadyModel } from '../home-model';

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

/** `hizbDone` hizb read in one day, `daysWithout` days without reading, then one page today. */
function backAfter(hizbDone: number, daysWithout: number): HomeReadyModel {
  const before = read(EMPTY_JOURNAL, 1, lastPageOf(hizbDone), addDays(TODAY, -(daysWithout + 1)));
  const next = lastPageOf(hizbDone) + 1;
  return buildHomeModel({
    journal: read(before, next, next, TODAY),
    settings: { dailyGoalPages: 5, userSeed: 2026, lastOpenedPage: null, pauses: [] },
    today: TODAY,
    hizbPageRanges: RANGES,
  });
}

async function translators(language: 'fr' | 'en' | 'ar') {
  const i18n = await showLanguage(language);
  return { home: i18n.getFixedT(language, 'home'), garden: i18n.getFixedT(language, 'garden') };
}

describe('VoiceOver, a young garden back from a drought after one page', () => {
  it.each([6, 10, 14, 20])(
    'is the young garden whose water runs, not « ranimé » (%i days)',
    async (days) => {
      const model = backAfter(1, days);
      const fr = await translators('fr');
      expect(homeSceneLabelOf(model, null, fr)).toBe('Jeune jardin, 1 hizb sur 60, l’eau coule');
      const en = await translators('en');
      expect(homeSceneLabelOf(model, null, en)).toBe(
        'Young garden, 1 of 60 hizb, the water is flowing',
      );
      const ar = await translators('ar');
      expect(homeSceneLabelOf(model, null, ar)).toBe('حديقة ناشئة، 1 من 60 حزبًا، الماء يجري');
    },
  );

  it('keeps « Jardin ranimé » for a garden that had a plant to revive (the first tree)', async () => {
    const fr = await translators('fr');
    expect(homeSceneLabelOf(backAfter(2, 6), null, fr)).toBe(
      'Jardin ranimé, 2 hizb sur 60, l’eau coule',
    );
  });

  it('leaves a young garden back after a short break as it was named before (D115)', async () => {
    const fr = await translators('fr');
    expect(homeSceneLabelOf(backAfter(1, 4), null, fr)).toBe('Jardin, 1 hizb sur 60, l’eau coule');
  });
});
