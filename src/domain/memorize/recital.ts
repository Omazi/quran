/**
 * Reciting a surah by heart on a blank page ("récitation de mémoire"): the words appear as they
 * are recited.
 *
 * The guiding rule is the one of the whole app (docs/specs/recognition.md): a word wrongly shown
 * as a mistake is worse than a mistake missed. So a change for the better (a word appears, a red
 * word clears) is taken on the first sign, and a change for the worse (a word turns red) only on
 * evidence:
 * - a word clearly other than the expected one (`isClearlyOtherWord`: not a close spelling, not
 *   a part of the word) is only a suspicion;
 * - it becomes a mistake when a second clearly other word follows with nothing that matches,
 *   when the reader stops after it (`mistakeAfterSilenceMs`), or when the reader goes on with
 *   the next words (it was said in the place of the expected word);
 * - words heard further on, with nothing clearly wrong at the place of the words in between,
 *   pass those words over as "unheard", never red: the engine drops words;
 * - words already revealed said again (a run at the verse), and the isti'adha or basmala said
 *   before the first word, are never wrong.
 *
 * The owner's decisions (27 November 2026): on a mistake, the right word appears in red, with a
 * light haptic (the `mistake` cue), and the recital goes on; the red clears when the word is said
 * again. A recital changes nothing in the khatma or the garden (D8).
 */
import {
  isClearlyOtherWord,
  isOpeningFormulaWord,
  isSameWordHeard,
  normalizeArabic,
} from '../recognition';
import { MEMORIZE_CONFIG } from './config';

/**
 * - `hidden`: not reached yet;
 * - `recited`: recited unaided, at the first try;
 * - `helped`: recited after the whole word was shown faintly;
 * - `red`: a mistake, the right word shown in red, waiting to be said again;
 * - `corrected`: was red, then said right;
 * - `unheard`: passed over without being heard (shown faintly, never counted as a mistake).
 */
export type RecitalMark = 'hidden' | 'recited' | 'helped' | 'red' | 'corrected' | 'unheard';

/** What just happened, for the sound, the haptic and the motion. */
export type RecitalCue = 'none' | 'reveal' | 'hint' | 'mistake' | 'corrected' | 'finished';

/** 0: nothing shown; 1: the first letter of the awaited word; 2: the whole word, faintly. */
export type RecitalHint = 0 | 1 | 2;

export interface RecitalState {
  /** The words of the surah, as the data writes them. */
  readonly words: readonly string[];
  readonly marks: readonly RecitalMark[];
  /** Index of the word awaited; equal to the number of words once the last is recited. */
  readonly next: number;
  /** Hint shown for the awaited word. */
  readonly hint: RecitalHint;
  /** Clearly other words heard at the awaited word since it was last awaited. */
  readonly suspects: number;
  /** Words heard in order after the awaited one, not yet enough to pass it over. */
  readonly ahead: number;
  /** Every word that turned red at some point, in order. */
  readonly everRed: readonly number[];
  readonly cue: RecitalCue;
}

export interface RecitalSummary {
  readonly total: number;
  readonly recited: number;
  readonly helped: number;
  readonly corrected: number;
  readonly unheard: number;
  /** Words still red at the end. */
  readonly red: number;
  readonly reachedEnd: boolean;
  /** Share of the words recited unaided, from 0 to 1. */
  readonly score: number;
  /** Words to review: every word that was red or helped, in order. */
  readonly toReview: readonly number[];
  /** The surah is known: end reached, nothing to review, `heldMinScore` reached. */
  readonly held: boolean;
}

/** A blank page, waiting for the first word. Throws a RangeError for an empty list. */
export function startRecital(words: readonly string[]): RecitalState {
  if (!Array.isArray(words) || words.length === 0) {
    throw new RangeError('A recital needs at least one word');
  }
  return {
    words,
    marks: words.map(() => 'hidden'),
    next: 0,
    hint: 0,
    suspects: 0,
    ahead: 0,
    everRed: [],
    cue: 'none',
  };
}

function hasLetters(word: string): boolean {
  return normalizeArabic(word).length > 0;
}

/** A mutable copy of a state, for the steps of one transition. */
interface Draft {
  marks: RecitalMark[];
  next: number;
  hint: RecitalHint;
  suspects: number;
  ahead: number;
  everRed: number[];
  cue: RecitalCue;
}

function turnRed(draft: Draft, index: number): void {
  draft.marks[index] = 'red';
  if (!draft.everRed.includes(index)) draft.everRed.push(index);
  draft.cue = 'mistake';
}

/**
 * The owner's decision (27 November 2026): a red word stays red behind the reader and the recital
 * goes on with the word after it; the red clears when the word is said again.
 */
function passRedWord(draft: Draft, total: number): void {
  const cue = draft.cue;
  awaitNext(draft, draft.next + 1, total);
  draft.cue = cue;
}

function awaitNext(draft: Draft, next: number, total: number): void {
  draft.next = next;
  draft.hint = 0;
  draft.suspects = 0;
  draft.ahead = 0;
  if (next >= total) draft.cue = 'finished';
}

function hearOne(words: readonly string[], draft: Draft, heard: string): void {
  const { next } = draft;
  if (next >= words.length || !hasLetters(heard)) return;
  const isWordAt = (index: number) =>
    index < words.length && isSameWordHeard(heard, words[index] ?? '');

  // The awaited word: it appears (or the red word clears).
  if (isWordAt(next)) {
    const mark = draft.marks[next];
    draft.marks[next] = mark === 'red' ? 'corrected' : draft.hint === 2 ? 'helped' : 'recited';
    draft.cue = mark === 'red' ? 'corrected' : 'reveal';
    awaitNext(draft, next + 1, words.length);
    return;
  }

  // A red word behind the reader, said again: it clears.
  const from = Math.max(0, next - MEMORIZE_CONFIG.repeatLookBehindWords);
  for (let index = next - 1; index >= from; index -= 1) {
    if (draft.marks[index] === 'red' && isWordAt(index)) {
      draft.marks[index] = 'corrected';
      draft.cue = 'corrected';
      return;
    }
  }

  // The words after the awaited one, in order: enough of them pass it over.
  if (isWordAt(next + 1 + draft.ahead)) {
    draft.ahead += 1;
    if (draft.ahead < MEMORIZE_CONFIG.wordsAheadToPassOver) return;
    const wasSaidInItsPlace = draft.suspects > 0;
    for (let index = next + 1; index <= next + draft.ahead; index += 1) {
      draft.marks[index] = 'recited';
    }
    if (draft.marks[next] !== 'red') {
      draft.marks[next] = 'unheard';
      draft.cue = 'reveal';
      if (wasSaidInItsPlace) turnRed(draft, next);
    }
    awaitNext(draft, next + 1 + draft.ahead, words.length);
    return;
  }

  // A word already revealed, said again: a run at the verse, never wrong.
  for (let index = next - 1; index >= from; index -= 1) {
    if (isWordAt(index)) {
      draft.ahead = 0;
      return;
    }
  }

  // What a reader says before reciting.
  if (next === 0 && isOpeningFormulaWord(heard)) return;

  // Only a clearly other word is evidence; a close or partial word is waited on.
  if (!isClearlyOtherWord(heard, words[next] ?? '')) return;
  draft.ahead = 0;
  draft.suspects += 1;
  if (draft.suspects >= MEMORIZE_CONFIG.wrongWordsForMistake && draft.marks[next] !== 'red') {
    turnRed(draft, next);
    passRedWord(draft, words.length);
  }
}

function toDraft(state: RecitalState): Draft {
  return {
    marks: [...state.marks],
    next: state.next,
    hint: state.hint,
    suspects: state.suspects,
    ahead: state.ahead,
    everRed: [...state.everRed],
    cue: 'none',
  };
}

function fromDraft(state: RecitalState, draft: Draft): RecitalState {
  return { ...state, ...draft };
}

/** The state after the engine heard `heard` (new words only, in order). */
export function hearRecital(state: RecitalState, heard: readonly string[]): RecitalState {
  const draft = toDraft(state);
  for (const word of heard) {
    const before = draft.cue;
    hearOne(state.words, draft, word);
    // A later word that changes nothing keeps the cue of the earlier one.
    if (draft.cue === 'none') draft.cue = before;
  }
  return fromDraft(state, draft);
}

/**
 * The state after `silentMs` of silence since the last word heard. The caller measures it and
 * calls again as it grows; calling with the same value twice changes nothing.
 */
export function noteSilence(state: RecitalState, silentMs: number): RecitalState {
  const draft = toDraft(state);
  const { next } = state;
  if (next < state.words.length && state.marks[next] !== 'red') {
    if (state.suspects > 0 && silentMs >= MEMORIZE_CONFIG.mistakeAfterSilenceMs) {
      turnRed(draft, next);
      passRedWord(draft, state.words.length);
    } else if (silentMs >= MEMORIZE_CONFIG.wholeWordAfterMs && state.hint < 2) {
      draft.hint = 2;
      draft.cue = 'hint';
    } else if (silentMs >= MEMORIZE_CONFIG.firstLetterAfterMs && state.hint < 1) {
      draft.hint = 1;
      draft.cue = 'hint';
    }
  }
  return fromDraft(state, draft);
}

export function summarizeRecital(state: RecitalState): RecitalSummary {
  const count = (mark: RecitalMark) => state.marks.filter((each) => each === mark).length;
  const total = state.words.length;
  const recited = count('recited');
  const toReview = state.marks
    .map((mark, index) => ({ mark, index }))
    .filter(({ mark, index }) => mark === 'helped' || state.everRed.includes(index))
    .map(({ index }) => index);
  const reachedEnd = state.next >= total;
  const score = recited / total;
  return {
    total,
    recited,
    helped: count('helped'),
    corrected: count('corrected'),
    unheard: count('unheard'),
    red: count('red'),
    reachedEnd,
    score,
    toReview,
    held: reachedEnd && toReview.length === 0 && score >= MEMORIZE_CONFIG.heldMinScore,
  };
}

/**
 * Share of a word, from its start, shown as its "first letter" hint: about one letter's worth,
 * between `hintMinShare` and `hintMaxShare`. The word itself is never cut: the screen shows it
 * whole and masks the rest. Throws a TypeError for anything that is not one word.
 */
export function firstLetterShare(word: string): number {
  const words = normalizeArabic(word);
  if (words.length !== 1) throw new TypeError(`Not one Arabic word: "${word}"`);
  const letters = (words[0] ?? '').length;
  return Math.min(
    MEMORIZE_CONFIG.hintMaxShare,
    Math.max(MEMORIZE_CONFIG.hintMinShare, 1 / letters),
  );
}
