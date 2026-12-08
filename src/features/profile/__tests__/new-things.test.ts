import { GARDEN_CATALOG, type GardenElement } from '@/domain/garden';
import type { GardenArrival, PeriodGrowth } from '@/domain/period-growth';
import { parseLocalDate } from '@/domain/shared/local-date';
import { getTranslator, initI18n, type AppLanguage } from '@/i18n';

import { dayLine, newThingsSentence, scrubDate, type SentencePart } from '../new-things';

initI18n('fr');

function element(id: string): GardenElement {
  const found = GARDEN_CATALOG.find((candidate) => candidate.id === id);
  if (found === undefined) throw new Error(id);
  return found;
}

const WEEK = ['tree-9', 'fountain', 'tree-10', 'flowers-4', 'tree-11', 'springs'];
const DAYS = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-04'];

function arrivals(ids: readonly string[]): GardenArrival[] {
  return ids.map((id, index) => ({
    step: element(id).hizb,
    element: element(id),
    date: parseLocalDate(DAYS[index % DAYS.length] ?? '2026-12-01'),
  }));
}

function growth(ids: readonly string[], next: PeriodGrowth['next'] = null): PeriodGrowth {
  return { khatm: 1, arrivals: arrivals(ids), next };
}

function words(language: AppLanguage) {
  return { profile: getTranslator(language, 'profile'), garden: getTranslator(language, 'garden') };
}

const text = (parts: readonly SentencePart[] | null) => parts?.map((part) => part.text).join('');
const named = (parts: readonly SentencePart[] | null) =>
  parts?.filter((part) => part.elementId !== undefined).map((part) => part.text);

describe('newThingsSentence › the sentence of what the period grew (questions.md)', () => {
  it('names the six new things of the week, each one a word of its own', () => {
    const parts = newThingsSentence(growth(WEEK), words('fr'));
    expect(text(parts)).toBe(
      'Six nouveautés : un olivier, la fontaine, un figuier, des fleurs, un cyprès et des sources.',
    );
    expect(named(parts)).toEqual([
      'un olivier',
      'la fontaine',
      'un figuier',
      'des fleurs',
      'un cyprès',
      'des sources',
    ]);
    expect(parts?.find((part) => part.text === 'la fontaine')?.elementId).toBe('fountain');
    // The count leads the sentence, set apart (the mockup's bold).
    expect(parts?.[0]).toEqual({ text: 'Six nouveautés', isLead: true });
  });

  it('says it in English and in Arabic, the Arabic names joined by « و »', () => {
    expect(text(newThingsSentence(growth(WEEK), words('en')))).toBe(
      'Six new things: an olive tree, the fountain, a fig tree, flowers, a cypress, and springs.',
    );
    const arabic = newThingsSentence(growth(WEEK), words('ar'));
    expect(text(arabic)).toBe(
      'ستّ إضافات: شجرة زيتون، والنافورة، وشجرة تين، وأزهار، وشجرة سرو، وعيون ماء.',
    );
    // The « و » is not part of the name the finger touches.
    expect(named(arabic)?.[1]).toBe('النافورة');
  });

  it('says one, then two new things in words', () => {
    expect(text(newThingsSentence(growth(['fountain']), words('fr')))).toBe(
      'Une nouveauté : la fontaine.',
    );
    expect(text(newThingsSentence(growth(['tree-9', 'fountain']), words('fr')))).toBe(
      'Deux nouveautés : un olivier et la fontaine.',
    );
    expect(text(newThingsSentence(growth(['tree-9', 'fountain']), words('en')))).toBe(
      'Two new things: an olive tree and the fountain.',
    );
  });

  it('counts beyond six and names the two most recent, the last of the list: « 14 nouveautés, dont … »', () => {
    const ids = GARDEN_CATALOG.slice(10, 24).map((candidate) => candidate.id);
    const parts = newThingsSentence(growth(ids), words('fr'));
    expect(text(parts)).toBe('14 nouveautés, dont un cyprès et des sources');
    expect(text(newThingsSentence(growth(ids), words('ar')))).toBe(
      '14 إضافة، منها شجرة سرو، وعيون ماء',
    );
  });

  it('says what waits, and how many pages are left, when nothing arrived', () => {
    const next = { element: element('tree-12'), pagesLeft: 7 };
    expect(text(newThingsSentence(growth([], next), words('fr')))).toBe(
      'Rien de neuf encore : l’oranger t’attend, encore 7 pages.',
    );
    expect(text(newThingsSentence(growth([], next), words('ar')))).toBe(
      'لا جديد بعد: شجرة البرتقال تنتظرك، بقيت 7 صفحات.',
    );
    expect(text(newThingsSentence(growth([], { ...next, pagesLeft: 1 }), words('fr')))).toMatch(
      /encore 1 page\.$/,
    );
  });

  it('says nothing when nothing arrived and nothing waits', () => {
    expect(newThingsSentence(growth([]), words('fr'))).toBeNull();
  });
});

describe('scrubDate and dayLine › the line under the finger', () => {
  it('writes « Mardi 1er décembre », « Tuesday, December 1 », « الثلاثاء 1 ديسمبر »', () => {
    const tuesday = parseLocalDate('2026-12-01');
    expect(scrubDate(tuesday, 'fr', getTranslator('fr', 'profile'))).toBe('Mardi 1er décembre');
    expect(scrubDate(tuesday, 'en', getTranslator('en', 'profile'))).toBe('Tuesday, December 1');
    expect(scrubDate(tuesday, 'ar', getTranslator('ar', 'profile'))).toBe('الثلاثاء 1 ديسمبر');
    expect(scrubDate(parseLocalDate('2026-12-02'), 'fr', getTranslator('fr', 'profile'))).toBe(
      'Mercredi 2 décembre',
    );
  });

  it('says the day, its pages and what arrived: « Mardi 1er décembre · 10 pages · la fontaine »', () => {
    const tuesday = parseLocalDate('2026-12-01');
    const line = dayLine(
      { date: tuesday, pages: 10, arrivals: arrivals(['tree-9', 'fountain']).slice(1) },
      'fr',
      words('fr'),
    );
    expect(line).toBe('Mardi 1er décembre · 10 pages · la fontaine');
  });

  it('says « Pas de lecture » on a day without a page, and nothing of what arrived', () => {
    expect(
      dayLine({ date: parseLocalDate('2026-12-03'), pages: 0, arrivals: [] }, 'fr', words('fr')),
    ).toBe('Jeudi 3 décembre · Pas de lecture');
  });
});
