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
  foldHeldVowels,
  isClearlyOtherWord,
  isCloseToWord,
  isExplainedByNeighbours,
  isMergedPair,
  isOpeningFormulaWord,
  isPairExplainedByNeighbours,
  isPieceOfWord,
  letterCount,
  RECOGNITION_CONFIG,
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
  /** Words heard since the last one that matched the text (D70). */
  readonly sinceMatch: number;
  /** The latest word heard, to see a word the reading cut in two (D70). */
  readonly lastHeard: string | null;
}

/** What the recital needs to know beyond the surah (D70), as `FollowOptions` for the reader. */
export interface RecitalOptions {
  /**
   * True when a heard word is one word of the Quran (`isQuranWord` of the data layer): a word
   * the engine made up is never evidence of a mistake. Without it, every word counts.
   */
  readonly isQuranWord?: (word: string) => boolean;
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
    sinceMatch: 0,
    lastHeard: null,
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
  sinceMatch: number;
  lastHeard: string | null;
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

function hearOne(
  words: readonly string[],
  draft: Draft,
  said: string,
  isQuranWord: (word: string) => boolean,
): void {
  const heard = foldHeldVowels(said);
  const { next } = draft;
  if (next >= words.length || !hasLetters(heard)) return;
  const previous = draft.lastHeard;
  draft.lastHeard = heard;
  // Words the engine made up came just before: they stood for the words in between (D70).
  const afterMadeUp = draft.sinceMatch > 0;
  // Exactly one word since the last match, and it was clearly another word: said in place of the
  // awaited one. With made-up words around it, the engine was lost, and it proves nothing.
  const saidInItsPlace =
    draft.suspects > 0 &&
    draft.sinceMatch === 1 &&
    previous !== null &&
    letterCount(previous) >= RECOGNITION_CONFIG.minLoneEvidenceLetters;
  const isWordAt = (index: number) =>
    index >= 0 && index < words.length && isSameWordHeard(heard, words[index] ?? '');
  const matched = () => {
    draft.sinceMatch = 0;
  };

  // The awaited word: it appears (or the red word clears).
  if (isWordAt(next)) {
    reveal(draft, next, words.length);
    matched();
    return;
  }

  // A red word behind the reader, said again: it clears.
  const from = Math.max(0, next - MEMORIZE_CONFIG.repeatLookBehindWords);
  for (let index = next - 1; index >= from; index -= 1) {
    if (draft.marks[index] === 'red' && isWordAt(index)) {
      draft.marks[index] = 'corrected';
      draft.cue = 'corrected';
      matched();
      return;
    }
  }

  // The words after the awaited one, in order: enough of them pass it over.
  if (isWordAt(next + 1 + draft.ahead)) {
    draft.ahead += 1;
    matched();
    if (draft.ahead < MEMORIZE_CONFIG.wordsAheadToPassOver && !afterMadeUp) return;
    const wasSaidInItsPlace = saidInItsPlace;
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

  // This word and the one before it heard in a row a little further on: the reader is there,
  // the words between were dropped by the engine (Whisper writes once a phrase said twice,
  // « لَيۡلَةُ ٱلۡقَدۡرِ » in 97:2-3), D70. Passed over as unheard, never red.
  for (let at = next + 2; previous !== null && at <= next + 4 && at < words.length; at += 1) {
    if (!isWordAt(at) || !isSameWordHeard(previous, words[at - 1] ?? '')) continue;
    for (let skipped = next; skipped < at - 1; skipped += 1) {
      if (draft.marks[skipped] === 'hidden') draft.marks[skipped] = 'unheard';
    }
    draft.marks[at - 1] = 'recited';
    reveal(draft, at, words.length);
    matched();
    return;
  }

  // The awaited word and the next said as one (idgham, a quick reading), D70.
  if (next + 1 < words.length && isMergedPair(heard, words[next]!, words[next + 1]!)) {
    reveal(draft, next, words.length);
    reveal(draft, next + 1, words.length);
    matched();
    return;
  }

  // A word already revealed, said again (a run at the verse, the verse before taken again), or
  // the rest of the word just revealed that the reading cut in two: never wrong.
  if (next > 0 && isPieceOfWord(heard, words[next - 1]!)) {
    matched();
    return;
  }
  for (let index = next - 1; index >= from; index -= 1) {
    if (isWordAt(index)) {
      draft.ahead = 0;
      matched();
      return;
    }
  }
  // Further back (the verse before, a long one, said again): only as a run, the word heard before
  // this one being the word before it there. The first word of such a run is at most a suspicion.
  const farthest = Math.max(0, next - MEMORIZE_CONFIG.repeatRunLookBehindWords);
  for (let index = from - 1; index >= farthest && previous !== null; index -= 1) {
    if (isWordAt(index) && index > 0 && isSameWordHeard(previous, words[index - 1] ?? '')) {
      draft.ahead = 0;
      draft.suspects = 0;
      matched();
      return;
    }
  }

  // What a reader says before reciting.
  if (next === 0 && isOpeningFormulaWord(heard)) return;

  // A word close to the awaited one: the engine's spelling of it, or a part of it (D70). After
  // words the engine made up, a word close to one of the next few: the words in between are
  // passed over as unheard (faint, never red), as the reader's follow moves on.
  if (next > 0 && normalizeArabic(heard).join('').length >= 2) {
    const reach = afterMadeUp
      ? Math.min(draft.sinceMatch + 1, MEMORIZE_CONFIG.maxWordsSinceMatch + 1)
      : 0;
    for (let ahead = 0; ahead <= reach && next + ahead < words.length; ahead += 1) {
      const index = next + ahead;
      if (!isCloseToWord(heard, words[index]!) && !(ahead > 0 && isWordAt(index))) continue;
      for (let skipped = next; skipped < index; skipped += 1) {
        if (draft.marks[skipped] === 'hidden') draft.marks[skipped] = 'unheard';
      }
      reveal(draft, index, words.length);
      matched();
      return;
    }
  }

  draft.sinceMatch += 1;
  if (
    draft.suspects > 0 &&
    previous !== null &&
    isPairExplainedByNeighbours(previous, heard, words.slice(Math.max(0, next - 1), next + 3))
  ) {
    // A suspicious word and this one, together one word the reading cut in two: no suspicion.
    draft.suspects = 0;
    return;
  }
  // Made-up words since the last match: the engine is lost, what it writes proves nothing; and a
  // made-up word after a suspicious one takes the suspicion away.
  const lost = draft.sinceMatch > 1 && draft.suspects === 0;
  if (lost || !isEvidenceOfMistake(words, draft, heard, previous, isQuranWord)) {
    draft.suspects = 0;
    return;
  }
  draft.ahead = 0;
  draft.suspects += 1;
  if (draft.suspects >= MEMORIZE_CONFIG.wrongWordsForMistake && draft.marks[next] !== 'red') {
    turnRed(draft, next);
    passRedWord(draft, words.length);
  }
}

/** The awaited word at `index` appears (or its red clears), and the next one is awaited. */
function reveal(draft: Draft, index: number, total: number): void {
  const mark = draft.marks[index];
  draft.marks[index] = mark === 'red' ? 'corrected' : draft.hint === 2 ? 'helped' : 'recited';
  draft.cue = mark === 'red' ? 'corrected' : 'reveal';
  awaitNext(draft, index + 1, total);
}

/**
 * A heard word is evidence of a mistake (D70, as the reader's `isEvidenceOfMistake`) only when the
 * reading is understood (a word was revealed, and a word matched among the last few heard), it is
 * clearly another word than the awaited one, a word of the Quran, and not a piece of the words
 * around that the reading cut elsewhere.
 */
function isEvidenceOfMistake(
  words: readonly string[],
  draft: Draft,
  heard: string,
  previous: string | null,
  isQuranWord: (word: string) => boolean,
): boolean {
  const { next } = draft;
  if (next === 0 || draft.sinceMatch > MEMORIZE_CONFIG.maxWordsSinceMatch) return false;
  if (letterCount(heard) < RECOGNITION_CONFIG.minEvidenceLetters) return false;
  if (!isClearlyOtherWord(heard, words[next] ?? '')) return false;
  if (!isQuranWord(heard)) return false;
  const around = words.slice(next - 1, next + 3);
  // A whole word from further on: the reader is there, the engine dropped the words between
  // (words further on are never a mistake). No proof.
  if (around.slice(2).some((each) => isSameWordHeard(heard, each))) return false;
  return !isExplainedByNeighbours(heard, around, previous ?? undefined);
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
    sinceMatch: state.sinceMatch,
    lastHeard: state.lastHeard,
  };
}

function fromDraft(state: RecitalState, draft: Draft): RecitalState {
  return { ...state, ...draft };
}

const EVERY_WORD = () => true;

const CUE_WEIGHT: Readonly<Record<RecitalCue, number>> = {
  none: 0,
  hint: 1,
  reveal: 2,
  finished: 3,
  corrected: 4,
  mistake: 5,
};

/** The state after the engine heard `heard` (new words only, in order). */
export function hearRecital(
  state: RecitalState,
  heard: readonly string[],
  options: RecitalOptions = {},
): RecitalState {
  const draft = toDraft(state);
  const isQuranWord = options.isQuranWord ?? EVERY_WORD;
  for (const word of heard) {
    const before = draft.cue;
    hearOne(state.words, draft, word, isQuranWord);
    // Of the words heard together, the cue that matters most is the one given: a mistake is not
    // hidden by the word revealed after it (D70: the engine gives several words at once).
    if (CUE_WEIGHT[draft.cue] < CUE_WEIGHT[before]) draft.cue = before;
  }
  return fromDraft(state, draft);
}

/**
 * What the screen shows while a reading is not confirmed yet (D70, as the reader's
 * `previewRecitation`): the words of the latest reading appear as they would, but none turns red,
 * no cue plays, and the recital itself does not move: the next reading may change them.
 */
export function previewRecital(
  state: RecitalState,
  unconfirmed: readonly string[],
  options: RecitalOptions = {},
): RecitalState {
  if (unconfirmed.length === 0) return state;
  const ahead = hearRecital(state, unconfirmed, options);
  // Words that would turn a word red are not shown before they are confirmed.
  if (ahead.next <= state.next || ahead.everRed.length > state.everRed.length) return state;
  const shown = new Set<RecitalMark>(['recited', 'helped', 'unheard']);
  const marks = state.marks.map((mark, index) => {
    const after = ahead.marks[index]!;
    return mark === 'hidden' && shown.has(after) ? after : mark;
  });
  return { ...state, marks, next: ahead.next, hint: 0, suspects: 0, ahead: 0, cue: 'none' };
}

/**
 * The silence the hints count (D70): none while a voice is heard, then the time since the voice
 * stopped or the last word was heard, whichever is later. A long madd or a slow reader is not a
 * reader searching for the next word, even if no word is confirmed yet (D68 counted from the
 * moment a voice started, and a voice held for 3 s brought a hint while the reader recited).
 */
export interface RecitalSilence {
  /** A word was heard at `at` (ms). */
  heard(at: number): RecitalSilence;
  /** The voice was heard (`on`) or stopped at `at` (ms). */
  voice(on: boolean, at: number): RecitalSilence;
  /** The silence at `now` (ms), to give to `noteSilence`. */
  silentMs(now: number): number;
}

export function recitalSilence(startedAt = 0): RecitalSilence {
  const make = (since: number, voice: boolean): RecitalSilence => ({
    heard: (at) => make(Math.max(since, at), voice),
    voice: (on, at) => (on === voice ? make(since, voice) : make(Math.max(since, at), on)),
    silentMs: (now) => (voice ? 0 : Math.max(0, now - since)),
  });
  return make(startedAt, false);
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
