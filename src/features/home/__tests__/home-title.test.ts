/**
 * The title of the home garden says what grows (award redesign, planche-02, owner's decision of
 * 30 November 2026, D90), in French, English and Arabic, and for a woman in Arabic.
 */
import { quranStructure } from '@/data/quran';
import { parseLocalDate } from '@/domain/shared/local-date';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';

import { buildReadingHistory, type ReadingHistoryName } from '../dev-preview/reading-histories';
import { homeRingOf } from '../home-garden';
import { buildHomeModel, type HomeReadyModel } from '../home-model';
import { homeTitleOf, isFirstDay } from '../home-title';

const TODAY = parseLocalDate('2026-11-24');
const RANGES = quranStructure.hizbPageRanges();

function modelOf(history: ReadingHistoryName): HomeReadyModel {
  return buildHomeModel({
    ...buildReadingHistory(history, TODAY, RANGES),
    today: TODAY,
    hizbPageRanges: RANGES,
  });
}

/** The thriving garden at hizb 25, its orange tree three pages in out of ten. */
function orangeAt(read: number): HomeReadyModel {
  const model = modelOf('thriving');
  const next = model.garden.nextElement;
  if (next === null) throw new Error('hizb 24 has a next element');
  return {
    ...model,
    garden: {
      ...model.garden,
      nextElement: { ...next, element: { ...next.element, kind: 'orange' } },
    },
    growingPages: { read, total: 10 },
  };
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

describe('homeTitleOf', () => {
  it('says what grows, then where the reading stands (planche-02)', async () => {
    const t = await translators('fr');
    const title = homeTitleOf(orangeAt(3), t);
    expect(title).toMatchObject({
      title: 'Un oranger pousse',
      subtitle: 'Hizb 25 : 3 pages sur 10',
      kind: 'growing',
    });
    expect(title.streak).toEqual({ kind: 'days', days: orangeAt(3).streakDays });
  });

  it('in English and in Arabic', async () => {
    expect(homeTitleOf(orangeAt(3), await translators('en')).title).toBe(
      'An orange tree is growing',
    );
    const ar = homeTitleOf(orangeAt(3), await translators('ar'));
    expect(ar.title).toBe('شجرة برتقال تنمو');
    expect(ar.subtitle).toBe('الحزب 25: 3 صفحات من 10');
  });

  it('keeps the count shown until the drop lands (« la ligne avance »)', async () => {
    const t = await translators('fr');
    expect(homeTitleOf(orangeAt(4), t, { growingRead: 3 }).subtitle).toBe(
      'Hizb 25 : 3 pages sur 10',
    );
    expect(homeTitleOf(orangeAt(4), t).subtitle).toBe('Hizb 25 : 4 pages sur 10');
  });

  it('day one: « Une terre nue », what the first page does, « Premier jour », no ring', async () => {
    const model = modelOf('bare-earth');
    expect(isFirstDay(model)).toBe(true);
    const fr = homeTitleOf(model, await translators('fr'));
    expect(fr).toMatchObject({
      title: 'Une terre nue',
      subtitle: 'Ta première page fait couler l’eau.',
      streak: { kind: 'firstDay' },
    });
    expect(homeTitleOf(model, await translators('ar')).title).toBe('أرض جرداء');
    expect(homeTitleOf(model, await translators('ar', 'female')).subtitle).toBe(
      'صفحتكِ الأولى تُجري الماء.',
    );
    // Once a page is read, it is a garden that grows.
    expect(isFirstDay(modelOf('first-pages'))).toBe(false);
  });

  it.each<[ReadingHistoryName, string]>([
    ['thirsty', 'Ton jardin a soif'],
    ['wilting', 'Ton jardin fane'],
    ['dying', 'Ton jardin se dessèche'],
  ])('a drought (%s): the state, the exact effort, no streak, no ring', async (history, words) => {
    const title = homeTitleOf(modelOf(history), await translators('fr'));
    expect(title).toEqual({
      title: words,
      subtitle: 'Une page suffit pour que l’eau revienne',
      streak: null,
      kind: 'thirsty',
    });
  });

  it('nothing grows: « Ton jardin » and the hizb count', async () => {
    const model = modelOf('thriving');
    const complete = { ...model, garden: { ...model.garden, nextElement: null } };
    const title = homeTitleOf(complete, await translators('fr'));
    expect(title.title).toBe('Ton jardin');
    // The ring is `homeRingOf`'s alone (D115): none where nothing grows.
    expect(homeRingOf(complete).shows).toBe(false);
  });

  it('never a pill that says « 0 jour de suite »', async () => {
    const model = { ...orangeAt(3), streakDays: 0 };
    expect(homeTitleOf(model, await translators('fr')).streak).toBeNull();
  });
});
