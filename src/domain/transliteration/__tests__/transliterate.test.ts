import { splitVerseWords } from '../../quran';
import { READING_EXCEPTIONS, transliterateVerse, type SpellingScheme } from '..';
import { uthmaniVerse } from '../test-support/uthmani';

/** The verse in Latin letters, its words joined by single spaces. */
function latin(key: string, scheme: SpellingScheme = 'fr'): string {
  const { text, ref } = uthmaniVerse(key);
  return transliterateVerse(text, ref, scheme)
    .map((word) => word.text)
    .join(' ');
}

/** One word of a verse in Latin letters. */
function latinWord(key: string, index: number, scheme: SpellingScheme = 'fr'): string {
  const { text, ref } = uthmaniVerse(key);
  const word = transliterateVerse(text, ref, scheme)[index];
  if (word === undefined) throw new Error(`No word ${index} in ${key}`);
  return word.text;
}

describe('the phonetics of Al-Fatiha, French spelling (sample validated by the owner)', () => {
  it.each([
    ['1:1', 'bismi llâhi r-raḥmâni r-raḥîm'],
    ['1:2', 'al-ḥamdou lillâhi rabbi l-‘âlamîn'],
    ['1:3', 'ar-raḥmâni r-raḥîm'],
    ['1:4', 'mâliki yawmi d-dîn'],
    ['1:5', 'iyyâka na‘boudou wa-iyyâka nasta‘în'],
    ['1:6', 'ihdina ṣ-ṣirâṭa l-moustaqîm'],
    ['1:7', 'ṣirâṭa lladhîna an‘amta ‘alayhim ghayri l-maghḍoûbi ‘alayhim wala ḍ-ḍâllîn'],
  ])('%s', (key, expected) => {
    expect(latin(key)).toBe(expected);
  });
});

describe('rule: the English spelling writes u, sh and ā ī ū', () => {
  it('writes Al-Fatiha 2 and 5 the English way', () => {
    expect(latin('1:2', 'en')).toBe('al-ḥamdu lillāhi rabbi l-‘ālamīn');
    expect(latin('1:5', 'en')).toBe('iyyāka na‘budu wa-iyyāka nasta‘īn');
  });

  it('writes sh in English and ch in French', () => {
    expect(latinWord('2:20', 14, 'en')).toBe('shâ’a'.replace('â', 'ā'));
    expect(latinWord('2:20', 14, 'fr')).toBe('châ’a');
  });
});

describe('rule: long vowels', () => {
  it('lengthens a vowel before an alif, a waw or a yeh of prolongation', () => {
    expect(latin('1:4')).toBe('mâliki yawmi d-dîn');
    expect(latinWord('2:3', 1)).toBe('you’minoûna');
  });

  it('reads the superscript alef as a long a', () => {
    expect(latinWord('1:3', 0)).toBe('ar-raḥmâni');
  });

  it('reads the small waw and the small yeh as long vowels (ṣilat al-hā’)', () => {
    expect(latin('2:22')).toContain('fa-akhraja bihî');
    expect(latin('2:255')).toContain('lahoû mâ fi s-samâwâti');
    expect(latin('2:2')).toBe('dhâlika l-kitâbou lâ rayba fîhi houdal lil-mouttaqîn');
  });

  it('writes the diphthongs ay and aw', () => {
    expect(latinWord('1:4', 1)).toBe('yawmi');
    expect(latinWord('1:7', 3)).toBe('‘alayhim');
  });
});

describe('rule: shadda doubles the consonant', () => {
  it('doubles the letter that carries it', () => {
    expect(latinWord('1:5', 0)).toBe('iyyâka');
    expect(latinWord('2:2', 6)).toBe('lil-mouttaqîn');
  });

  it('says once the doubled letter that opens a verse (merged with the verse before)', () => {
    expect(latinWord('2:177', 0)).toBe('laysa');
    expect(latinWord('2:245', 0)).toBe('man');
  });
});

describe('rule: the article', () => {
  it('says "al-" before a moon letter', () => {
    expect(latinWord('1:2', 0)).toBe('al-ḥamdou');
  });

  it('merges into a sun letter: "ar-raḥmān", "d-dīn"', () => {
    expect(latinWord('1:3', 0)).toBe('ar-raḥmâni');
    expect(latinWord('1:4', 2)).toBe('d-dîn');
  });

  it('keeps the article after li without alif: "lil-muttaqīn"', () => {
    expect(latinWord('2:2', 6)).toBe('lil-mouttaqîn');
  });

  it('after bi: "bil-ghayb"', () => {
    expect(latinWord('2:3', 2)).toBe('bil-ghaybi');
  });
});

describe('rule: hamzat al-wasl', () => {
  it('is silent inside a verse', () => {
    expect(latin('1:1')).toBe('bismi llâhi r-raḥmâni r-raḥîm');
  });

  it('is said at the start of a verse, with the vowel of the word', () => {
    expect(latinWord('1:6', 0)).toBe('ihdina');
    expect(latinWord('1:2', 0)).toBe('al-ḥamdou');
    expect(latinWord('96:1', 0)).toBe('iqra’');
  });

  it('shortens a long vowel before it: "fi l-arḍ"', () => {
    expect(latin('2:11')).toContain('fi l-arḍi');
  });

  it('gives a tanwin before it the vowel i: "-ni"', () => {
    expect(latin('2:180')).toContain('khayrani l-waṣiyyatou');
  });

  it('is never written as a hamza', () => {
    expect(latin('2:255')).not.toMatch(/’l-/);
  });
});

describe('rule: idgham, a letter merged across two words', () => {
  it('writes the merged sound at the end of the word that gives it', () => {
    expect(latin('2:2')).toContain('houdal lil-mouttaqîn');
    expect(latin('2:5')).toContain('houdam mir rabbihim');
  });

  it('keeps a clear n when nothing is doubled after it', () => {
    expect(latin('2:4')).toContain('min qablika');
  });
});

describe('rule: iqlab, n said m before b', () => {
  it('turns a noon with the small meem into m', () => {
    expect(latin('2:27')).toContain('mim ba‘di');
  });

  it('turns a tanwin written as a vowel and a small meem into m', () => {
    expect(latin('38:71')).toContain('khâliqoum bacharam min ṭîn');
  });

  it('turns a hamza with tanwin and small meem into m: "hanī’am bimā"', () => {
    expect(latin('52:19')).toBe('kouloû wachraboû hanî’am bimâ kountoum ta‘maloûn');
  });
});

describe('rule: pause at the end of the verse', () => {
  it('drops the last short vowel', () => {
    expect(latinWord('1:2', 3)).toBe('l-‘âlamîn');
  });

  it('turns the tanwin -an into a long a', () => {
    expect(latinWord('18:1', 10)).toBe('‘iwajâ');
  });

  it('turns a tā’ marbūṭa into h', () => {
    expect(latin('104:1')).toBe('wayloul likoulli houmazatil loumazah');
  });

  it('drops the long vowel of a small waw: "lahū" said "lah"', () => {
    expect(latin('112:4')).toBe('walam yakoul lahoû koufouwan aḥad');
    expect(latinWord('99:7', 5)).toBe('yarah');
  });

  it('says the alif kept for the pause only at the end: "ana" goes on, "anā" stops', () => {
    expect(latin('2:258')).toContain('qâla ana ouḥyî');
    expect(latinWord('33:10', 15)).toBe('ẓ-ẓounoûnâ');
  });
});

describe('rule: the disjoined letters', () => {
  it.each([
    ['2:1', 'alif lâm mîm'],
    ['19:1', 'kâf hâ yâ ‘ayn ṣâd'],
    ['20:1', 'ṭâ hâ'],
    ['42:1', 'ḥâ mîm'],
    ['42:2', '‘ayn sîn qâf'],
    ['36:1', 'yâ sîn'],
  ])('%s is named letter by letter', (key, expected) => {
    expect(latin(key)).toBe(expected);
  });

  it('keeps the letter names as one Latin word when the verse goes on', () => {
    expect(latin('10:1')).toBe('alif lâm râ tilka âyâtou l-kitâbi l-ḥakîm');
    expect(latinWord('68:1', 0)).toBe('noûn');
  });
});

describe('rule: the tatweel carries the signs of a letter', () => {
  it('gives its vowel to the letter before: "kallā"', () => {
    expect(latinWord('83:14', 0)).toBe('kallâ');
  });

  it('is a hamza when it carries one: "l-āna", "shay’an"', () => {
    expect(latin('2:71')).toContain('qâlou l-âna');
    expect(latinWord('2:48', 7)).toBe('chay’an');
  });

  it('is a yeh when it carries a small yeh and a vowel: "nuḥyiya", "waliyyiya"', () => {
    expect(latinWord('25:49', 0)).toBe('linouḥyiya');
    expect(latinWord('7:196', 1)).toBe('waliyyiya');
  });

  it('lengthens the i before it with a small yeh alone: "ibrāhīm"', () => {
    expect(latinWord('2:124', 2)).toBe('ibrâhîma');
    expect(latin('2:61')).toContain('n-nabiyyîna');
  });
});

describe('rule: the name of Allah has its long a', () => {
  it('writes "llāh", "lillāh", "allāhumma"', () => {
    expect(latinWord('1:1', 1)).toBe('llâhi');
    expect(latinWord('1:2', 1)).toBe('lillâhi');
    expect(latinWord('3:26', 1)).toBe('llâhoumma');
  });

  it('finds the name whatever the order of the shadda and the fatha', () => {
    const fathaFirst =
      '\u0628\u0650\u0633\u06E1\u0645\u0650 \u0671\u0644\u0644\u064E\u0651\u0647\u0650';
    const words = transliterateVerse(fathaFirst, { surah: 1, verse: 1 }, 'fr');
    expect(words[1]?.text).toBe('llâh');
  });
});

describe('rule: a hamza after wa, fa or bi is set apart by a hyphen', () => {
  it('writes "wa-iyyāka", "fa-innahū"', () => {
    expect(latinWord('1:5', 2)).toBe('wa-iyyâka');
    expect(latin('2:97')).toContain('fa-innahoû');
    expect(latinWord('3:21', 3)).toBe('bi-âyâti');
  });

  it('keeps a hamza with a sukun after the prefix written: "fa’ti" (26:31)', () => {
    expect(latin('26:31')).toBe('qâla fa’ti bihî in kounta mina ṣ-ṣâdiqîn');
  });

  it('leaves a root that only looks like a prefix whole: "ba’īsim" (7:165)', () => {
    expect(latinWord('7:165', 14)).toBe('ba’îsim');
  });
});

describe('rule: the exceptions of Hafs, to be reviewed', () => {
  it('reads majrēhā with imala (11:41)', () => {
    expect(latinWord('11:41', 5)).toBe('majrêhâ');
    expect(latinWord('11:41', 5, 'en')).toBe('majrēhā');
  });

  it('keeps "ta’mannā" and marks its ishmam (12:11)', () => {
    const { text, ref } = uthmaniVerse('12:11');
    const word = transliterateVerse(text, ref, 'fr')[5];
    expect(word?.text).toBe('ta’mannâ');
    expect(word?.specialReading).toBe('ishmam');
    expect(word?.soundsToWatch[0]).toEqual({ kind: 'reading', reading: 'ishmam' });
  });

  it('softens the second hamza of a’a‘jamiyyun (41:44, tas-hil)', () => {
    expect(latinWord('41:44', 8)).toBe('a-a‘jamiyyoun');
  });

  it('reads a ṣād with the small sīn above as a sīn (2:245, 7:69)', () => {
    expect(latinWord('2:245', 13)).toBe('wayabsouṭou');
    expect(latinWord('7:69', 21)).toBe('basṭatan');
  });

  it('keeps the ṣād of al-muṣayṭirūn, the more common reading (52:37)', () => {
    expect(latinWord('52:37', 6)).toBe('l-mouṣayṭiroûn');
  });

  it('does not merge across a sakt (75:27, 83:14)', () => {
    expect(latin('75:27')).toBe('waqîla man râq');
    expect(latin('83:14')).toBe('kallâ bal râna ‘alâ qouloûbihim mâ kânoû yaksiboûn');
  });

  it('says the small noon of nunjī (21:88)', () => {
    expect(latin('21:88')).toContain('nounji l-mou’minîn');
  });

  it('says the yeh of ātāniya before the name of Allah (27:36)', () => {
    expect(latin('27:36')).toContain('âtâniya llâhou');
  });

  it('marks every entry as to be reviewed', () => {
    expect(READING_EXCEPTIONS.length).toBeGreaterThanOrEqual(10);
    for (const entry of READING_EXCEPTIONS) expect(entry.status).toBe('to-review');
  });

  it('names each entry by a position whose Arabic word is the one written in the table', () => {
    for (const entry of READING_EXCEPTIONS) {
      const { text, ref } = uthmaniVerse(`${entry.surah}:${entry.verse}`);
      expect(splitVerseWords(text)[entry.word]).toBe(entry.arabic);
      const word = transliterateVerse(text, ref, 'fr')[entry.word];
      expect(word?.specialReading).toBe(entry.reading);
      expect(word?.reviewStatus).toBe('to-review');
    }
  });

  it('gives no special reading to an ordinary word', () => {
    const { text, ref } = uthmaniVerse('1:1');
    for (const word of transliterateVerse(text, ref, 'fr')) {
      expect(word.specialReading).toBeNull();
      expect(word.reviewStatus).toBeNull();
    }
  });
});

describe('rule: syllables', () => {
  it('cuts a word where a consonant opens a new vowel', () => {
    const { text, ref } = uthmaniVerse('67:2');
    const words = transliterateVerse(text, ref, 'fr');
    expect(words[3]?.text).toBe('wal-ḥayâta');
    expect(words[3]?.syllables).toEqual(['wal', 'ḥa', 'yâ', 'ta']);
  });

  it('keeps a hamza inside a word and drops the one the word does not write', () => {
    const { text, ref } = uthmaniVerse('2:3');
    expect(transliterateVerse(text, ref, 'fr')[1]?.syllables).toEqual(['you’', 'mi', 'noû', 'na']);
  });

  it('cuts the disjoined letters by letter name', () => {
    const { text, ref } = uthmaniVerse('2:1');
    expect(transliterateVerse(text, ref, 'en')[0]?.syllables).toEqual(['a', 'lif', 'lām', 'mīm']);
  });

  it('gives the syllables back the whole word, without hyphens and spaces', () => {
    const { text, ref } = uthmaniVerse('2:255');
    for (const word of transliterateVerse(text, ref, 'fr')) {
      expect(word.syllables.join('')).toBe(word.text.replace(/[- ]/g, ''));
    }
  });
});

describe('rule: the sounds to watch', () => {
  it('lists the heavy letters, ‘ayn and the written hamza in order, each once', () => {
    const { text, ref } = uthmaniVerse('1:7');
    const word = transliterateVerse(text, ref, 'fr')[5];
    expect(word?.text).toBe('l-maghḍoûbi');
    expect(word?.soundsToWatch).toEqual([
      { kind: 'letter', letter: 'gh' },
      { kind: 'letter', letter: 'D' },
    ]);
  });

  it('does not list the hamza a word does not write', () => {
    const { text, ref } = uthmaniVerse('1:5');
    expect(transliterateVerse(text, ref, 'fr')[0]?.soundsToWatch).toEqual([]);
  });

  it('lists a hamza written inside a word', () => {
    const { text, ref } = uthmaniVerse('2:3');
    expect(transliterateVerse(text, ref, 'fr')[1]?.soundsToWatch).toEqual([
      { kind: 'letter', letter: 'hamza' },
    ]);
  });
});

describe('invalid input', () => {
  it('refuses an unknown spelling scheme', () => {
    const { text, ref } = uthmaniVerse('1:1');
    expect(() => transliterateVerse(text, ref, 'de' as SpellingScheme)).toThrow(RangeError);
  });

  it('refuses an empty text and a text with a double space', () => {
    expect(() => transliterateVerse('', { surah: 1, verse: 1 }, 'fr')).toThrow(RangeError);
    expect(() => transliterateVerse('بِسۡمِ  ٱللَّهِ', { surah: 1, verse: 1 }, 'fr')).toThrow(RangeError);
  });

  it('refuses a word without any letter', () => {
    expect(() => transliterateVerse('بِسۡمِ ۖ', { surah: 1, verse: 1 }, 'fr')).toThrow(RangeError);
  });

  it('refuses a verse reference that is not whole numbers', () => {
    expect(() => transliterateVerse('بِسۡمِ', { surah: 1.5, verse: 1 }, 'fr')).toThrow(RangeError);
  });
});
