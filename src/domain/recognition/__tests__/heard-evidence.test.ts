import {
  createQuranWordBook,
  foldHeldVowels,
  isCloseToWord,
  isExplainedByNeighbours,
  isMergedPair,
  isPieceOfWord,
  isRepeatedBefore,
  isSplitWord,
} from '../heard-evidence';
import { normalizeArabic } from '../normalize';

const VERSES = [
  'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ',
  'ٱلۡحَمۡدُ لِلَّهِ رَبِّ ٱلۡعَٰلَمِينَ',
  'ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ',
  'مَٰلِكِ يَوۡمِ ٱلدِّينِ',
  'إِيَّاكَ نَعۡبُدُ وَإِيَّاكَ نَسۡتَعِينُ',
  'فَسَبِّحۡ بِحَمۡدِ رَبِّكَ',
  'كُنَّا',
];

describe('the words of the Quran (D70)', () => {
  const isQuranWord = createQuranWordBook(VERSES.flatMap((verse) => normalizeArabic(verse)));

  it('knows a word of the Quran, however the engine spells it', () => {
    expect(isQuranWord('فَسَبِّحْ')).toBe(true);
    expect(isQuranWord('يَوْمِ')).toBe(true);
    expect(isQuranWord('الرَّحْمَنِ')).toBe(true);
  });

  it('does not know what the engine makes up from a word it heard badly', () => {
    // Measured (D68, D70): « أَو وَّزَنُوهُمۡ » read « مَوْوَزَانٌ », the basmala read « فَبِمَارَكِينَ ».
    expect(isQuranWord('مَوْوَزَانٌ')).toBe(false);
    expect(isQuranWord('فَبِمَارَكِينَ')).toBe(false);
  });

  it('is not a word of the Quran when it is more than one word or none', () => {
    expect(isQuranWord('يوم الدين')).toBe(false);
    expect(isQuranWord('...')).toBe(false);
  });
});

describe('a word close to the expected one (D70)', () => {
  it('is close when only its end or a few letters differ', () => {
    expect(isCloseToWord('وَزَنُوا', 'وَّزَنُوهُمۡ')).toBe(true);
    expect(isCloseToWord('يَخْفِرُونَ', 'يُخۡسِرُونَ')).toBe(true);
    expect(isCloseToWord('إِيَّا', 'إِيَّاكَ')).toBe(true);
  });

  it('is not close when it is another word', () => {
    expect(isCloseToWord('يَوْمِ', 'نَعۡبُدُ')).toBe(false);
    expect(isCloseToWord('فَسَبِّحْ', 'مَٰلِكِ')).toBe(false);
    expect(isCloseToWord('النَّاسِ', 'ٱلرَّحۡمَٰنِ')).toBe(false);
  });
});

describe('words merged or cut in two by the reading (idgham, D70)', () => {
  it('finds two expected words read as one', () => {
    expect(isMergedPair('مِنَّاسِ', 'مِنَ', 'ٱلنَّاسِ')).toBe(true);
    expect(isMergedPair('يَاأَيُّهَا', 'يَٰٓأَيُّهَا', 'ٱلنَّاسُ')).toBe(false);
  });

  it('finds one expected word read as two', () => {
    expect(isSplitWord('مِنْ', 'نَاسٍ', 'مِّنَ')).toBe(false);
    expect(isSplitWord('إِيَّا', 'كَ', 'إِيَّاكَ')).toBe(true);
    expect(isSplitWord('نَسْتَ', 'عِينُ', 'نَسۡتَعِينُ')).toBe(true);
  });
});

describe('a word explained by the letters of the words around (D70)', () => {
  const around = ['إِيَّاكَ', 'نَعۡبُدُ', 'وَإِيَّاكَ'];

  it('explains the pieces of words the reading cut elsewhere', () => {
    // Measured: « إِيَّاكَ نَعۡبُدُ » read « إِيَّا كَنَا عَضُدُ ».
    expect(isExplainedByNeighbours('كَنَا', around, 'إِيَّا')).toBe(true);
    expect(isExplainedByNeighbours('عَضُدُ', around, 'كَنَا')).toBe(true);
    expect(isExplainedByNeighbours('اكَنَعْبُدُ', around)).toBe(true);
  });

  it('does not explain another word of the Quran said in their place', () => {
    expect(isExplainedByNeighbours('يَوْمِ', around)).toBe(false);
    expect(isExplainedByNeighbours('فَسَبِّحْ', around)).toBe(false);
    expect(isExplainedByNeighbours('الْعَالَمِينَ', around)).toBe(false);
    // A short word is often a piece of the letters around by chance (« يم » in « الرحيم »).
    expect(isExplainedByNeighbours('يَوْمِ', ['رَبِّ', 'ٱلۡعَٰلَمِينَ', 'ٱلرَّحۡمَٰنِ', 'ٱلرَّحِيمِ'], 'رَبِّ')).toBe(false);
  });

  it('explains nothing without words around', () => {
    expect(isExplainedByNeighbours('كَنَا', [])).toBe(false);
  });
});

describe('the rest of a word the reading cut in two (D70)', () => {
  it('is its beginning or its end', () => {
    expect(isPieceOfWord('إِيَّا', 'إِيَّاكَ')).toBe(true);
    expect(isPieceOfWord('عِينُ', 'نَسۡتَعِينُ')).toBe(true);
  });

  it('is not another word that only looks like it', () => {
    expect(isPieceOfWord('النَّاسِ', 'ٱللَّهِ')).toBe(false);
  });
});

describe('a long vowel held (madd, D70)', () => {
  it('is written once, whatever the beats', () => {
    expect(foldHeldVowels('الضَّالِّييينَ')).toBe('الضالين');
    expect(foldHeldVowels('نَسْتَعِيييينُ')).toBe('نستعين');
    expect(foldHeldVowels('يَقُوووولُ')).toBe('يقول');
  });

  it('leaves every other word as it is, vowels included', () => {
    expect(foldHeldVowels('الرَّحِيمِ')).toBe('الرَّحِيمِ');
    expect(foldHeldVowels('دَاوُودَ')).toBe('دَاوُودَ');
  });
});

describe('a phrase the text says twice in a row (D70)', () => {
  const words = 'وَمَآ أَدۡرَىٰكَ مَا لَيۡلَةُ ٱلۡقَدۡرِ لَيۡلَةُ ٱلۡقَدۡرِ خَيۡرٞ مِّنۡ أَلۡفِ شَهۡرٖ'.split(' ');

  it('is found when the words passed over were just said', () => {
    expect(isRepeatedBefore(words, 5, 7, 40)).toBe(true);
  });

  it('is not found for words said for the first time', () => {
    expect(isRepeatedBefore(words, 7, 9, 40)).toBe(false);
    expect(isRepeatedBefore(words, 0, 2, 40)).toBe(false);
  });
});
