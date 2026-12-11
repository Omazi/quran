import {
  followAt,
  parseSurahTimings,
  verseLengthMs,
  type ListeningItem,
  type SurahTimings,
} from '..';

/** Al-Fatiha 1:1 and 1:2 of Alafasy_128kbps in quran-align (release of 24 November 2016). */
const FATIHA_FILE = {
  format: 1,
  reciter: 'mishary-alafasy',
  surah: 1,
  verses: [
    [1, 1, 60, 550, 2, 2, 10, 690, 3, 3, 10, 1130, 4, 4, 10, 3510],
    [1, 1, 80, 880, 2, 2, 10, 830, 3, 3, 10, 650, 4, 4, 10, 2670],
  ],
};

const verseOne: ListeningItem = {
  kind: 'verse',
  verse: { surah: 1, verse: 1 },
  recording: { surah: 1, verse: 1 },
};

describe('rule 7 — a timing file per reciter and surah, refused when malformed', () => {
  const timings = parseSurahTimings(FATIHA_FILE, {
    reciterId: 'mishary-alafasy',
    surah: 1,
    verseCount: 2,
  });

  it('turns the gaps and lengths into times of the recording', () => {
    expect(timings.verses[0]).toEqual([
      { firstWord: 1, lastWord: 1, startMs: 60, endMs: 610 },
      { firstWord: 2, lastWord: 2, startMs: 620, endMs: 1310 },
      { firstWord: 3, lastWord: 3, startMs: 1320, endMs: 2450 },
      { firstWord: 4, lastWord: 4, startMs: 2460, endMs: 5970 },
    ]);
  });

  it('keeps a verse without timings as an empty list', () => {
    const file = { ...FATIHA_FILE, verses: [[], FATIHA_FILE.verses[1]] };
    const parsed = parseSurahTimings(file, {
      reciterId: 'mishary-alafasy',
      surah: 1,
      verseCount: 2,
    });
    expect(parsed.verses[0]).toEqual([]);
  });

  const expectation = { reciterId: 'mishary-alafasy', surah: 1, verseCount: 2 } as const;
  const malformed: [string, unknown][] = [
    ['not an object', [1, 2]],
    ['another format', { ...FATIHA_FILE, format: 2 }],
    ['another reciter', { ...FATIHA_FILE, reciter: 'saud-ash-shuraim' }],
    ['another surah', { ...FATIHA_FILE, surah: 2 }],
    ['a verse missing', { ...FATIHA_FILE, verses: [FATIHA_FILE.verses[0]] }],
    ['an incomplete segment', { ...FATIHA_FILE, verses: [[1, 1, 60], []] }],
    ['word 0', { ...FATIHA_FILE, verses: [[0, 1, 60, 550], []] }],
    ['last word before first', { ...FATIHA_FILE, verses: [[2, 1, 60, 550], []] }],
    ['words going back', { ...FATIHA_FILE, verses: [[2, 2, 60, 550, 1, 1, 10, 100], []] }],
    ['a negative gap', { ...FATIHA_FILE, verses: [[1, 1, -60, 550], []] }],
    ['a fraction', { ...FATIHA_FILE, verses: [[1, 1, 60.5, 550], []] }],
  ];
  it.each(malformed)('refuses %s', (_, raw) => {
    expect(() => parseSurahTimings(raw, expectation)).toThrow(/Corrupted recitation timings/);
  });

  it('gives the length of a timed verse: the end of its last word', () => {
    expect(verseLengthMs(timings.verses[0] ?? [])).toBe(5970);
    expect(verseLengthMs([])).toBeNull();
  });
});

describe('rule 8 — the word being recited', () => {
  const timings: SurahTimings = parseSurahTimings(FATIHA_FILE, {
    reciterId: 'mishary-alafasy',
    surah: 1,
    verseCount: 2,
  });
  const at = (positionMs: number, item: ListeningItem = verseOne) =>
    followAt({ item, timings, positionMs });

  it('lights the word whose segment has started', () => {
    expect(at(60)).toEqual({
      kind: 'words',
      verse: { surah: 1, verse: 1 },
      words: { first: 1, last: 1, wordCount: 4, untimedAfterFirst: 0 },
    });
    expect(at(1320)).toMatchObject({ kind: 'words', words: { first: 3, last: 3 } });
  });

  it('holds the word in the short gap until the next one starts', () => {
    expect(at(615)).toMatchObject({ kind: 'words', words: { first: 1 } });
  });

  it('holds the last word after the end of the recording', () => {
    expect(at(9000)).toMatchObject({ kind: 'words', words: { first: 4 } });
  });

  // D144: the owner does not want the whole verse lit at the start of a verse; the light waits
  // on the first word until the voice reaches it.
  it('lights the first word before the voice reaches it (D144)', () => {
    expect(at(0)).toEqual({
      kind: 'words',
      verse: { surah: 1, verse: 1 },
      words: { first: 1, last: 1, wordCount: 4, untimedAfterFirst: 0 },
    });
    expect(at(59)).toMatchObject({ kind: 'words', words: { first: 1, last: 1 } });
  });

  it('lights a segment of several words as one', () => {
    const merged = parseSurahTimings(
      { ...FATIHA_FILE, verses: [[1, 2, 60, 1000, 3, 4, 10, 2000], []] },
      { reciterId: 'mishary-alafasy', surah: 1, verseCount: 2 },
    );
    expect(followAt({ item: verseOne, timings: merged, positionMs: 1500 })).toMatchObject({
      kind: 'words',
      words: { first: 3, last: 4 },
    });
  });

  // D145: the timings may name more words than the verse shown (they count the words of the
  // Tanzil text). Reading them on the text shown is `shownWordsOf`, not this function.
  it('counts the words the timings name, and those left without a run after the first', () => {
    const lettersCut = parseSurahTimings(
      { ...FATIHA_FILE, verses: [[1, 1, 60, 1000, 3, 3, 10, 500, 4, 4, 10, 500], []] },
      { reciterId: 'mishary-alafasy', surah: 1, verseCount: 2 },
    );
    expect(followAt({ item: verseOne, timings: lettersCut, positionMs: 1200 })).toMatchObject({
      kind: 'words',
      words: { first: 3, last: 3, wordCount: 4, untimedAfterFirst: 1 },
    });
  });

  it('lights no word without timings', () => {
    expect(followAt({ item: verseOne, timings: null, positionMs: 1000 })).toEqual({
      kind: 'verse',
      verse: { surah: 1, verse: 1 },
    });
  });

  it('lights nothing during the basmala', () => {
    const basmala: ListeningItem = { kind: 'basmala', surah: 2, recording: { surah: 1, verse: 1 } };
    expect(at(1000, basmala)).toEqual({ kind: 'none' });
  });

  it('lights no word when the timings are of another surah', () => {
    const otherSurah: ListeningItem = {
      kind: 'verse',
      verse: { surah: 2, verse: 1 },
      recording: { surah: 2, verse: 1 },
    };
    expect(at(1000, otherSurah)).toEqual({ kind: 'verse', verse: { surah: 2, verse: 1 } });
  });

  it('refuses a negative or non-finite position', () => {
    expect(() => at(-1)).toThrow(RangeError);
    expect(() => at(Number.POSITIVE_INFINITY)).toThrow(RangeError);
    expect(() => at(Number.NaN)).toThrow(RangeError);
  });
});
