import { shownWordsOf, type WordAlignment } from '../word-alignment';

/** A verse of five words, cut the same way by the timings and by the text shown. */
const PLAIN: WordAlignment = {
  shownWordCount: 5,
  timedTextWordCount: 5,
  timedWordCount: 5,
  untimedAfterFirst: 0,
  difference: null,
};

/** 2:77, in the simple spelling: « أَولَا » is written « أَو لَا », so ten words are shown for nine. */
const SPLIT: WordAlignment = {
  shownWordCount: 10,
  timedTextWordCount: 9,
  timedWordCount: 9,
  untimedAfterFirst: 0,
  difference: { kind: 'split', word: 1 },
};

/** 27:20, in the Uthmani shown: « مَا لِىَ » is written « مَالِيَ », so eleven words for twelve. */
const JOINED: WordAlignment = {
  shownWordCount: 11,
  timedTextWordCount: 12,
  timedWordCount: 12,
  untimedAfterFirst: 0,
  difference: { kind: 'joined', word: 4 },
};

/** 15:1 for Al-Husary: the timings cut « الٓرۚ » in two and leave the second half without a run. */
const LETTERS_CUT: WordAlignment = {
  shownWordCount: 6,
  timedTextWordCount: 6,
  timedWordCount: 7,
  untimedAfterFirst: 1,
  difference: null,
};

describe('where a word of the timings falls in the text shown (D145)', () => {
  it('leaves the words as they are when the two texts cut them the same way', () => {
    expect(shownWordsOf(PLAIN, 1, 1)).toEqual({ first: 1, last: 1 });
    expect(shownWordsOf(PLAIN, 2, 4)).toEqual({ first: 2, last: 4 });
    expect(shownWordsOf(PLAIN, 5, 5)).toEqual({ first: 5, last: 5 });
  });

  it('lights both words when the text shown writes one word of the timings as two', () => {
    expect(shownWordsOf(SPLIT, 1, 1)).toEqual({ first: 1, last: 2 });
    expect(shownWordsOf(SPLIT, 2, 2)).toEqual({ first: 3, last: 3 });
    expect(shownWordsOf(SPLIT, 9, 9)).toEqual({ first: 10, last: 10 });
    expect(shownWordsOf(SPLIT, 1, 2)).toEqual({ first: 1, last: 3 });
  });

  it('lights the word once when the text shown writes two words of the timings as one', () => {
    expect(shownWordsOf(JOINED, 3, 3)).toEqual({ first: 3, last: 3 });
    expect(shownWordsOf(JOINED, 4, 4)).toEqual({ first: 4, last: 4 });
    expect(shownWordsOf(JOINED, 5, 5)).toEqual({ first: 4, last: 4 });
    expect(shownWordsOf(JOINED, 6, 6)).toEqual({ first: 5, last: 5 });
    expect(shownWordsOf(JOINED, 12, 12)).toEqual({ first: 11, last: 11 });
    expect(shownWordsOf(JOINED, 4, 6)).toEqual({ first: 4, last: 5 });
  });

  it('the words the timings make of the detached letters light the opening word', () => {
    expect(shownWordsOf(LETTERS_CUT, 1, 1)).toEqual({ first: 1, last: 1 });
    expect(shownWordsOf(LETTERS_CUT, 2, 2)).toEqual({ first: 1, last: 1 });
    expect(shownWordsOf(LETTERS_CUT, 3, 3)).toEqual({ first: 2, last: 2 });
    expect(shownWordsOf(LETTERS_CUT, 7, 7)).toEqual({ first: 6, last: 6 });
  });

  it('lights nothing when the words the timings add are not the letters left without a run', () => {
    expect(shownWordsOf({ ...LETTERS_CUT, untimedAfterFirst: 0 }, 3, 3)).toBeNull();
    expect(shownWordsOf({ ...LETTERS_CUT, untimedAfterFirst: 2 }, 3, 3)).toBeNull();
  });

  it('lights nothing when the text shown counts words the table does not explain', () => {
    // The simple spelling writes a word as two and nothing says where: the old `isAligned`.
    expect(shownWordsOf({ ...PLAIN, shownWordCount: 6 }, 1, 1)).toBeNull();
    expect(shownWordsOf({ ...PLAIN, shownWordCount: 4 }, 1, 1)).toBeNull();
    // A difference that does not fit the counts of the verse.
    expect(shownWordsOf({ ...SPLIT, shownWordCount: 9 }, 1, 1)).toBeNull();
    expect(shownWordsOf({ ...JOINED, shownWordCount: 12 }, 1, 1)).toBeNull();
  });

  it('lights nothing when the timings name a word the text shown does not have', () => {
    expect(shownWordsOf(PLAIN, 6, 6)).toBeNull();
    expect(shownWordsOf(PLAIN, 5, 6)).toBeNull();
    expect(shownWordsOf(JOINED, 13, 13)).toBeNull();
  });

  it('lights nothing when the difference names a word outside the verse', () => {
    expect(shownWordsOf({ ...SPLIT, difference: { kind: 'split', word: 10 } }, 1, 1)).toBeNull();
    expect(shownWordsOf({ ...SPLIT, difference: { kind: 'split', word: 0 } }, 1, 1)).toBeNull();
    expect(shownWordsOf({ ...JOINED, difference: { kind: 'joined', word: 12 } }, 1, 1)).toBeNull();
  });

  it('refuses a verse or a run that cannot be', () => {
    expect(() => shownWordsOf(PLAIN, 0, 1)).toThrow(RangeError);
    expect(() => shownWordsOf(PLAIN, 3, 2)).toThrow(RangeError);
    expect(() => shownWordsOf(PLAIN, 1.5, 2)).toThrow(RangeError);
    expect(() => shownWordsOf({ ...PLAIN, shownWordCount: 0 }, 1, 1)).toThrow(RangeError);
    expect(() => shownWordsOf({ ...PLAIN, timedWordCount: 0 }, 1, 1)).toThrow(RangeError);
    expect(() => shownWordsOf({ ...PLAIN, timedTextWordCount: -1 }, 1, 1)).toThrow(RangeError);
    expect(() => shownWordsOf({ ...PLAIN, untimedAfterFirst: -1 }, 1, 1)).toThrow(RangeError);
  });
});
