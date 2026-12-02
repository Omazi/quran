import { quranRepository } from '@/data/quran';
import type { VerseKey } from '@/domain/quran';
import { parseLocalDate } from '@/domain/shared/local-date';

import { VERSE_MAX_WORDS } from '../config';
import {
  dayOfYear,
  RUB_EL_HIZB,
  VERSE_LIST_STATUS,
  VERSE_OF_THE_DAY_KEYS,
  verseOfTheDay,
  versesFor,
  verseWordCount,
  widgetVerseText,
  type WidgetVerseFile,
} from '../verse-of-the-day';
import { readText, repoPath } from '../test-support/node-files';

const FILE: WidgetVerseFile = JSON.parse(
  readText(repoPath('targets/widgets/verses-of-the-day.json')),
);
const date = parseLocalDate;

describe('the list of « Verset du jour »', () => {
  it('is still to be validated by the owner, and says so', () => {
    expect(FILE.status).toBe(VERSE_LIST_STATUS);
    expect(FILE.status).toBe('à valider');
  });

  it('holds the 64 verses of the provisional list, in its order', () => {
    expect(FILE.verses.map((verse) => verse.key)).toEqual(VERSE_OF_THE_DAY_KEYS);
    expect(VERSE_OF_THE_DAY_KEYS).toHaveLength(64);
    expect(new Set(VERSE_OF_THE_DAY_KEYS).size).toBe(64);
  });

  it('shows each verse as the data layer gives it, adjusted for the font only', async () => {
    for (const verse of FILE.verses) {
      const stored = (await quranRepository.getVerse(verse.key as VerseKey, 'uthmani')).text;
      expect(verse.text).toBe(widgetVerseText(stored));
      expect(verse.words).toBe(verseWordCount(stored));
    }
  });

  it('never shows the sign ۞ (owner’s decision): 15:49 and 35:15 start with their first word', async () => {
    for (const key of ['15:49', '35:15']) {
      const stored = (await quranRepository.getVerse(key as VerseKey, 'uthmani')).text;
      expect(stored.startsWith(RUB_EL_HIZB)).toBe(true);
      const shown = FILE.verses.find((verse) => verse.key === key)?.text ?? '';
      expect(shown).not.toContain(RUB_EL_HIZB);
      expect(shown.startsWith(' ')).toBe(false);
    }
    expect(FILE.verses.every((verse) => !verse.text.includes(RUB_EL_HIZB))).toBe(true);
  });

  it('keeps 13:28, cited alone (owner’s decision)', () => {
    expect(FILE.verses.find((verse) => verse.key === '13:28')?.words).toBe(11);
  });

  it('only whole verses short enough for the medium widget; 35 for the small one', () => {
    expect(FILE.verses.every((verse) => verse.words <= VERSE_MAX_WORDS.medium)).toBe(true);
    expect(versesFor(FILE.verses, 'small')).toHaveLength(35);
    expect(versesFor(FILE.verses, 'medium')).toHaveLength(64);
  });

  it('opens the reader on the verse, at its page', () => {
    const verse = FILE.verses.find((candidate) => candidate.key === '94:5');
    expect(verse?.page).toBe(597);
    expect(verse?.link).toBe('quranapp://reader/597?verse=94:5&source=widget');
    expect(verse?.reference).toEqual({
      fr: 'Ash-Sharh, verset 5',
      en: 'Ash-Sharh, verse 5',
      ar: 'الشرح، الآية 5',
    });
  });
});

describe('the draw: the day of the year, modulo the length of the list', () => {
  it('numbers the days of the year from 1', () => {
    expect(dayOfYear(date('2026-01-01'))).toBe(1);
    expect(dayOfYear(date('2026-03-01'))).toBe(60);
    expect(dayOfYear(date('2028-03-01'))).toBe(61);
    expect(dayOfYear(date('2026-12-31'))).toBe(365);
    expect(dayOfYear(date('2028-12-31'))).toBe(366);
  });

  // The Swift widget (targets/widgets/VerseWidget.swift) makes the same sum: these dates are the
  // table both must agree on (Calendar.ordinality(of: .day, in: .year), minus 1, modulo the count).
  it.each([
    ['2026-01-01', 'small', '1:2'],
    ['2026-01-01', 'medium', '1:2'],
    ['2026-01-04', 'small', '2:152'],
    ['2026-01-04', 'medium', '2:45'],
    ['2026-02-05', 'small', '1:2'],
    ['2026-11-30', 'small', '87:1'],
    ['2026-11-30', 'medium', '11:115'],
  ] as const)('%s, %s widget: %s', (day, family, key) => {
    expect(verseOfTheDay(FILE.verses, date(day), family).key).toBe(key);
  });

  it('changes every day, the same for everyone', () => {
    const first = verseOfTheDay(FILE.verses, date('2026-11-30'), 'medium');
    const next = verseOfTheDay(FILE.verses, date('2026-12-01'), 'medium');
    expect(next.key).not.toBe(first.key);
    expect(verseOfTheDay(FILE.verses, date('2026-11-30'), 'medium')).toEqual(first);
  });
});
