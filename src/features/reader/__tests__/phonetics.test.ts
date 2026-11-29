import {
  answerOfChoice,
  choiceOfAnswer,
  createLatinMemory,
  READS_ARABIC_ANSWERS,
  showsArabic,
  showsLatin,
  speechLanguageOf,
  spellingSchemeOf,
  type ReadsArabicAnswer,
} from '../phonetics';

const BASMALA = 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ';
const FIRST = { surah: 1, verse: 1 };

describe('the spelling follows the interface language (D58)', () => {
  it('writes the French way in French, the English way in English and Arabic', () => {
    expect(spellingSchemeOf('fr')).toBe('fr');
    expect(spellingSchemeOf('en')).toBe('en');
    expect(spellingSchemeOf('ar')).toBe('en');
  });

  it('has VoiceOver read the Latin in the language of its spelling', () => {
    expect(speechLanguageOf('fr')).toBe('fr');
    expect(speechLanguageOf('en')).toBe('en');
  });
});

describe('the answer to « Tu lis l’arabe ? » sets the reader (D58)', () => {
  it('"Oui": the Arabic alone, a tap shows or hides the bars', () => {
    expect(choiceOfAnswer('yes')).toEqual({ display: 'arabic', wordTap: false });
  });

  it('"Un peu": the Arabic, a tap on a word shows its phonetics', () => {
    expect(choiceOfAnswer('a-little')).toEqual({ display: 'arabic', wordTap: true });
  });

  it('"Pas encore": the phonetics under each verse', () => {
    expect(choiceOfAnswer('not-yet')).toEqual({ display: 'arabic-phonetic', wordTap: true });
  });

  it('gives each choice back its answer', () => {
    for (const answer of READS_ARABIC_ANSWERS) {
      expect(answerOfChoice(choiceOfAnswer(answer))).toBe(answer);
    }
    expect(answerOfChoice({ display: 'phonetic', wordTap: false })).toBe('not-yet');
  });

  it('refuses an unknown answer', () => {
    expect(() => choiceOfAnswer('maybe' as ReadsArabicAnswer)).toThrow(RangeError);
  });
});

describe('what each display shows', () => {
  it('shows the Latin with the phonetics, the Arabic except for the phonetics alone', () => {
    expect([showsArabic('arabic'), showsLatin('arabic')]).toEqual([true, false]);
    expect([showsArabic('arabic-phonetic'), showsLatin('arabic-phonetic')]).toEqual([true, true]);
    expect([showsArabic('phonetic'), showsLatin('phonetic')]).toEqual([false, true]);
  });
});

describe('the memory of the verses spelled', () => {
  it('spells a verse once and gives the same words again', () => {
    const memory = createLatinMemory(4);
    const first = memory.wordsOf(FIRST, BASMALA, 'fr');
    expect(first.map((word) => word.text)).toEqual(['bismi', 'llâhi', 'r-raḥmâni', 'r-raḥîm']);
    expect(memory.wordsOf(FIRST, BASMALA, 'fr')).toBe(first);
  });

  it('keeps the two spellings apart', () => {
    const memory = createLatinMemory(4);
    expect(memory.wordsOf(FIRST, BASMALA, 'en')[1]?.text).toBe('llāhi');
    expect(memory.wordsOf(FIRST, BASMALA, 'fr')[1]?.text).toBe('llâhi');
    expect(memory.size).toBe(2);
  });

  it('forgets the verse seen longest ago past its limit', () => {
    const memory = createLatinMemory(2);
    const first = memory.wordsOf(FIRST, BASMALA, 'fr');
    memory.wordsOf({ surah: 1, verse: 2 }, BASMALA, 'fr');
    memory.wordsOf(FIRST, BASMALA, 'fr'); // seen again: now the newest
    memory.wordsOf({ surah: 1, verse: 3 }, BASMALA, 'fr');
    expect(memory.size).toBe(2);
    expect(memory.wordsOf(FIRST, BASMALA, 'fr')).toBe(first);
  });

  it('refuses a limit that is not a whole number from 1', () => {
    expect(() => createLatinMemory(0)).toThrow(RangeError);
    expect(() => createLatinMemory(1.5)).toThrow(RangeError);
  });
});
