/**
 * The verses of the memorial screens come from the app's Quran text, cut at whole words, and no
 * meaning is shown before it is validated (owner, 28 November 2026; D59).
 */
import uthmani from '../../../../assets/data/verses/uthmani.json';
import { splitVerseWords } from '@/domain/quran';

import { INNA_LILLAH, QURAN_DUAS, quoteText, shownMeaning, TAQABBAL } from '../quotes';

const U = uthmani as unknown as Record<string, string[]>;
const verse = (surah: number, number: number) => U[String(surah)]?.[number - 1] ?? '';
/** The letters of a word without its vowel signs, so that a test does not depend on their order. */
const letters = (word: string | undefined) =>
  (word ?? '').replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '');

describe('quotes', () => {
  it('cuts 2:156 after « قالوا » and 2:127 at « ربنا »', () => {
    const inna = quoteText(INNA_LILLAH, verse(2, 156));
    expect(splitVerseWords(inna)).toHaveLength(5);
    expect(inna).toBe(splitVerseWords(verse(2, 156)).slice(5).join(' '));
    expect(letters(splitVerseWords(verse(2, 156))[4])).toBe('قالوا');
    const words127 = splitVerseWords(verse(2, 127));
    expect(letters(words127[7])).toBe('ربنا');
    expect(quoteText(TAQABBAL, verse(2, 127))).toBe(words127.slice(7).join(' '));
  });

  it('keeps whole verses whole and cuts 17:24 at « رب ارحمهما »', () => {
    const [hashr, ibrahim, isra, nuh] = QURAN_DUAS;
    if (!hashr || !ibrahim || !isra || !nuh) throw new Error('four duas');
    expect(quoteText(hashr, verse(59, 10))).toBe(verse(59, 10));
    expect(quoteText(ibrahim, verse(14, 41))).toBe(verse(14, 41));
    expect(quoteText(nuh, verse(71, 28))).toBe(verse(71, 28));
    expect(quoteText(isra, verse(17, 24))).toBe(splitVerseWords(verse(17, 24)).slice(7).join(' '));
    expect(
      quoteText(isra, verse(17, 24)).endsWith(splitVerseWords(verse(17, 24)).at(-1) ?? ''),
    ).toBe(true);
  });

  it('refuses a word that is not in the verse', () => {
    expect(() => quoteText({ ...TAQABBAL, fromWord: 99 }, verse(2, 127))).toThrow(RangeError);
  });

  it('shows no meaning before it is validated, and none in Arabic', () => {
    for (const quote of [INNA_LILLAH, TAQABBAL, ...QURAN_DUAS]) {
      for (const meaning of Object.values(quote.meanings)) expect(meaning?.validated).toBe(false);
      expect(shownMeaning(quote, 'fr')).toBeNull();
      expect(shownMeaning(quote, 'en')).toBeNull();
      expect(shownMeaning(quote, 'ar')).toBeNull();
    }
    const validated = {
      ...TAQABBAL,
      meanings: { fr: { text: 'Sens validé', validated: true, source: 'test' } },
    };
    expect(shownMeaning(validated, 'fr')).toBe('Sens validé');
    expect(shownMeaning(validated, 'ar')).toBeNull();
  });
});
