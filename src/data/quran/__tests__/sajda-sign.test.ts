/**
 * The sign of prostration ۩ in the stored Uthmani text, for the fifteen verses of prostration
 * (D104). The text is checked, never changed: a verse without the sign would be shown by the
 * reader's margin marker, not by an invented sign.
 */

import { SAJDA_SIGN, SAJDA_VERSES, type VerseKey } from '@/domain/quran';

import { quranRepository } from '../index';

describe('Sajda — the sign ۩ in the Uthmani text (checked, the text is not changed)', () => {
  it('finds the sign of prostration in every one of the fifteen verses', async () => {
    const missing: string[] = [];
    for (const ref of SAJDA_VERSES) {
      const key: VerseKey = `${ref.surah}:${ref.verse}`;
      const verse = await quranRepository.getVerse(key, 'uthmani');
      if (!verse.text.includes(SAJDA_SIGN)) missing.push(key);
    }
    // Recorded result: no verse of prostration lacks the sign in the stored Uthmani text.
    expect(missing).toEqual([]);
  });
});
