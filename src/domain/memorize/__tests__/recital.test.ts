import { normalizeArabic } from '../../recognition';
import { MEMORIZE_CONFIG } from '../config';
import {
  firstLetterShare,
  hearRecital,
  noteSilence,
  startRecital,
  summarizeRecital,
  type RecitalState,
} from '../recital';
import { surahWords } from '../test-support/surahs';

/** Al-Fatiha as the data writes it: 29 words, the basmala first. */
const WORDS = surahWords(1);

/** A word as a speech engine writes it: plain spelling, no vowels. */
function said(index: number): string {
  return normalizeArabic(WORDS[index] ?? '').join(' ');
}

/** Words clearly other than any word of Al-Fatiha, as an engine writes them. */
const WRONG = ['الناس', 'الوسواس', 'الخناس'];

function recite(state: RecitalState, ...indexes: number[]): RecitalState {
  return hearRecital(state, indexes.map(said));
}

const { firstLetterAfterMs, wholeWordAfterMs, mistakeAfterSilenceMs } = MEMORIZE_CONFIG;

describe('a recital by heart: the page starts blank', () => {
  it('hides every word, waits for the first one, with no hint', () => {
    const state = startRecital(WORDS);
    expect(state.marks.every((mark) => mark === 'hidden')).toBe(true);
    expect(state.next).toBe(0);
    expect(state.hint).toBe(0);
    expect(state.cue).toBe('none');
  });

  it('throws for an empty surah', () => {
    expect(() => startRecital([])).toThrow(RangeError);
  });
});

describe('a word recited appears', () => {
  it('in ink, and the next word is awaited', () => {
    const state = recite(startRecital(WORDS), 0);
    expect(state.marks[0]).toBe('recited');
    expect(state.next).toBe(1);
    expect(state.cue).toBe('reveal');
  });

  it('the whole surah recited: finished, every word in ink', () => {
    const state = recite(startRecital(WORDS), ...WORDS.map((_, index) => index));
    expect(state.cue).toBe('finished');
    expect(state.marks.every((mark) => mark === 'recited')).toBe(true);
    expect(summarizeRecital(state)).toMatchObject({ reachedEnd: true, score: 1, held: true });
  });

  it('ignores the isti’adha said before the first word', () => {
    const state = hearRecital(startRecital(WORDS), ['أعوذ', 'بالله', 'من', 'الشيطان', 'الرجيم']);
    expect(state.marks.every((mark) => mark === 'hidden')).toBe(true);
    expect(recite(state, 0).marks[0]).toBe('recited');
  });

  it('ignores anything heard once the last word is recited', () => {
    const done = recite(startRecital(WORDS), ...WORDS.map((_, index) => index));
    expect(hearRecital(done, WRONG).marks).toEqual(done.marks);
  });
});

describe('a wrong word: red only when sure', () => {
  const afterThree = recite(startRecital(WORDS), 0, 1, 2);

  it('one clearly wrong word alone shows nothing yet: the engine may have misheard', () => {
    const state = hearRecital(afterThree, [WRONG[0] ?? '']);
    expect(state.marks[3]).toBe('hidden');
    expect(state.cue).toBe('none');
  });

  it('a wrong word put right at once is a slip the reader fixed: no mistake', () => {
    const state = recite(hearRecital(afterThree, [WRONG[0] ?? '']), 3);
    expect(state.marks[3]).toBe('recited');
    expect(summarizeRecital(state).toReview).toEqual([]);
  });

  it('two clearly wrong words in a row: the right word appears in red, and the recital goes on', () => {
    const state = hearRecital(afterThree, WRONG.slice(0, 2));
    expect(state.marks[3]).toBe('red');
    expect(state.next).toBe(4);
    expect(state.cue).toBe('mistake');
  });

  it('after a red word, the next words appear as they are recited', () => {
    const state = recite(hearRecital(afterThree, WRONG.slice(0, 2)), 4, 5);
    expect(state.marks.slice(3, 6)).toEqual(['red', 'recited', 'recited']);
    expect(state.next).toBe(6);
  });

  it('a wrong word, then the reader stops: the right word appears in red', () => {
    const wrong = hearRecital(afterThree, [WRONG[0] ?? '']);
    expect(noteSilence(wrong, mistakeAfterSilenceMs - 1).marks[3]).toBe('hidden');
    const state = noteSilence(wrong, mistakeAfterSilenceMs);
    expect(state.marks[3]).toBe('red');
    expect(state.next).toBe(4);
    expect(state.cue).toBe('mistake');
  });

  it('the red word said again clears to ink, counted as corrected and kept for review', () => {
    const red = hearRecital(afterThree, WRONG.slice(0, 2));
    const state = recite(red, 3);
    expect(state.marks[3]).toBe('corrected');
    expect(state.next).toBe(4);
    expect(state.cue).toBe('corrected');
    const summary = summarizeRecital(recite(state, ...WORDS.map((_, index) => index).slice(4)));
    expect(summary.corrected).toBe(1);
    expect(summary.toReview).toEqual([3]);
    expect(summary.score).toBeCloseTo(28 / 29);
  });

  it('a red word gives one mistake cue, not one per wrong word after it', () => {
    const red = hearRecital(afterThree, WRONG.slice(0, 2));
    expect(hearRecital(red, [WRONG[2] ?? '']).cue).toBe('none');
  });

  it('a word close to the right one is never red, even heard again and again', () => {
    // Only the beginning of ٱلۡمُسۡتَقِيمَ (word 19): not heard in full, not misread.
    let state = recite(startRecital(WORDS), ...WORDS.map((_, index) => index).slice(0, 19));
    state = hearRecital(state, ['المس', 'المس', 'المس']);
    state = noteSilence(state, mistakeAfterSilenceMs * 2);
    expect(state.marks[19]).not.toBe('red');
  });

  it('taking a run at the verse again is never wrong', () => {
    let state = recite(startRecital(WORDS), 0, 1, 2, 3, 4, 5, 6);
    state = recite(state, 4, 5);
    expect(state.marks.includes('red')).toBe(false);
    expect(recite(state, 7).marks[7]).toBe('recited');
  });
});

describe('words passed over', () => {
  const afterThree = recite(startRecital(WORDS), 0, 1, 2);

  it('one word heard further on is not enough to move', () => {
    const state = recite(afterThree, 4);
    expect(state.next).toBe(3);
    expect(state.marks[4]).toBe('hidden');
  });

  it('two words heard further on, in order: the word between shows as unheard, not red', () => {
    const state = recite(afterThree, 4, 5);
    expect(state.marks.slice(3, 6)).toEqual(['unheard', 'recited', 'recited']);
    expect(state.next).toBe(6);
    expect(summarizeRecital(state).toReview).toEqual([]);
  });

  it('a clearly wrong word said in its place, then the next two words: red, behind the reader', () => {
    const state = recite(hearRecital(afterThree, [WRONG[0] ?? '']), 4, 5);
    expect(state.marks.slice(3, 6)).toEqual(['red', 'recited', 'recited']);
    expect(state.cue).toBe('mistake');
  });

  it('a red word behind the reader, recited again, clears to ink', () => {
    const red = recite(hearRecital(afterThree, [WRONG[0] ?? '']), 4, 5);
    const state = recite(red, 3);
    expect(state.marks[3]).toBe('corrected');
    expect(state.next).toBe(6);
  });
});

describe('hesitation hints', () => {
  const waiting = recite(startRecital(WORDS), 0, 1);

  it('nothing before the first-letter delay', () => {
    expect(noteSilence(waiting, firstLetterAfterMs - 1).hint).toBe(0);
  });

  it('the first letter fades in after a pause', () => {
    const state = noteSilence(waiting, firstLetterAfterMs);
    expect(state.hint).toBe(1);
    expect(state.cue).toBe('hint');
  });

  it('the whole word fades in after a longer pause, and the word then counts as helped', () => {
    const hinted = noteSilence(noteSilence(waiting, firstLetterAfterMs), wholeWordAfterMs);
    expect(hinted.hint).toBe(2);
    const state = recite(hinted, 2);
    expect(state.marks[2]).toBe('helped');
    expect(state.hint).toBe(0);
    expect(summarizeRecital(state).toReview).toEqual([2]);
  });

  it('the first letter alone does not count as help', () => {
    const state = recite(noteSilence(waiting, firstLetterAfterMs), 2);
    expect(state.marks[2]).toBe('recited');
  });

  it('after a red word, the hints are for the word that follows it', () => {
    const red = hearRecital(waiting, WRONG.slice(0, 2));
    const state = noteSilence(red, firstLetterAfterMs);
    expect(state.next).toBe(3);
    expect(state.hint).toBe(1);
  });
});

describe('the end of a recital', () => {
  it('scores the words recited unaided, out of every word', () => {
    let state = recite(startRecital(WORDS), 0, 1);
    state = noteSilence(state, wholeWordAfterMs);
    state = recite(state, ...WORDS.map((_, index) => index).slice(2));
    const summary = summarizeRecital(state);
    expect(summary).toMatchObject({ total: 29, recited: 28, helped: 1, reachedEnd: true });
    expect(summary.score).toBeCloseTo(28 / 29);
    expect(summary.held).toBe(false);
  });

  it('a recital left before the end is not finished', () => {
    const summary = summarizeRecital(recite(startRecital(WORDS), 0, 1, 2));
    expect(summary.reachedEnd).toBe(false);
  });

  it('a red word left red at the end still counts as reached, not as recited', () => {
    let state = hearRecital(recite(startRecital(WORDS), 0, 1, 2), WRONG.slice(0, 2));
    state = recite(state, ...WORDS.map((_, index) => index).slice(4));
    const summary = summarizeRecital(state);
    expect(summary).toMatchObject({ reachedEnd: true, red: 1, recited: 28 });
    expect(summary.toReview).toEqual([3]);
  });
});

describe('the share of a word shown as its first letter', () => {
  it('is smaller for a longer word, between the configured bounds', () => {
    const short = firstLetterShare(WORDS[0] ?? ''); // بِسۡمِ
    const long = firstLetterShare(WORDS[19] ?? ''); // ٱلۡمُسۡتَقِيمَ
    expect(long).toBeLessThan(short);
    for (const word of WORDS) {
      expect(firstLetterShare(word)).toBeGreaterThanOrEqual(MEMORIZE_CONFIG.hintMinShare);
      expect(firstLetterShare(word)).toBeLessThanOrEqual(MEMORIZE_CONFIG.hintMaxShare);
    }
  });

  it('throws for something that is not one word', () => {
    expect(() => firstLetterShare('')).toThrow(TypeError);
  });
});
