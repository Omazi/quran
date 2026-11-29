/**
 * Following a recitation word by word on a page of the mushaf (docs/design/voix.png): which
 * word was just recited, which comes next, and which word to read again.
 *
 * A pure function over the words of the page as the data writes them and the words the speech
 * engine heard. Both are compared as the passage search compares them (`isSameWordHeard`: the
 * Uthmani script and the engine's plain spelling meet, a little transcription noise is allowed),
 * because a word marked to read again by mistake is worse than a mistake missed
 * (docs/specs/recognition.md). The rules (D68, measured on the voice bench):
 * - the word expected, or the one after it, moves the place on; a word passed over is red only if a
 *   clearly other word was heard in its place (the engine drops words: that is no mistake);
 * - a word only close to the expected one (transcription noise, `isClearlyOtherWord` false) is
 *   waited on, never red;
 * - the isti'adha and the basmala before the first word, and words already recited said again (a
 *   run at the verse), are never mistakes;
 * - three heard words in a row found further on (a verse left out) move the place there: the first
 *   word left out is red, as the owner wants a mistake shown while the recitation goes on.
 */
import {
  isClearlyOtherWord,
  isOpeningFormulaWord,
  isSameWordHeard,
  normalizeArabic,
} from '../recognition';

export const RECITATION_FOLLOW_CONFIG = Object.freeze({
  /** Words already recited that a word heard may repeat without being a mistake. */
  lookBehindWords: 10,
  /** Heard words in a row that must be found further on before the place jumps there. */
  jumpConfirmationWords: 3,
  /** How far ahead those words are looked for: a long verse or two (2:282 has 128 words). */
  jumpAheadWords: 80,
});

export interface FollowState {
  /** Index of the word expected next. Equal to the number of words once the last is recited. */
  readonly next: number;
  /** Index of the word just recited, or null before the first one. */
  readonly current: number | null;
  /** Index of a word to read again (misread, or left out with a verse), or null. */
  readonly reread: number | null;
  /** A clearly other word was heard at the expected place since the place last moved. */
  readonly misheard: boolean;
  /** The latest words heard, to find the reader again further on. */
  readonly recent: readonly string[];
}

/** Before the word at `from`: nothing recited, nothing to read again. */
export function startFollowing(from: number): FollowState {
  if (!Number.isInteger(from) || from < 0) {
    throw new RangeError(`A recitation starts at a word index of 0 or more, got ${from}`);
  }
  return { next: from, current: null, reread: null, misheard: false, recent: [] };
}

function hasLetters(word: string): boolean {
  return normalizeArabic(word).length > 0;
}

/**
 * The state after the engine heard `heard`, in order. `pageWords` are the words of the page as
 * the data layer gives them; they are only compared, never changed.
 */
export function followRecitation(
  state: FollowState,
  pageWords: readonly string[],
  heard: readonly string[],
): FollowState {
  if (state.next > pageWords.length) {
    throw new RangeError(`Word ${state.next} is past the ${pageWords.length} words of the page`);
  }
  const config = RECITATION_FOLLOW_CONFIG;
  let { next, current, reread, misheard } = state;
  let recent = state.recent;
  let changed = false;
  for (const word of heard) {
    if (!hasLetters(word) || next >= pageWords.length) continue;
    changed = true;
    recent = [...recent, word].slice(-config.jumpConfirmationWords);
    const isWordAt = (index: number) =>
      index >= 0 && index < pageWords.length && isSameWordHeard(word, pageWords[index] ?? '');
    if (isWordAt(next)) {
      // The word misread is now recited, or the recitation went on past a word left out: the
      // reminder has done its work.
      reread = null;
      current = next;
      next += 1;
      misheard = false;
      continue;
    }
    if (isWordAt(next + 1)) {
      // A word passed over: red only if another word was said in its place.
      reread = misheard ? next : null;
      current = next + 1;
      next += 2;
      misheard = false;
      continue;
    }
    // The reader said the word again, or the engine gave it twice.
    if (current !== null && isWordAt(current)) continue;
    // What a reader says before reciting.
    if (current === null && isOpeningFormulaWord(word)) continue;
    // A run at the verse: words already recited, said again.
    let isRepeat = false;
    const from = Math.max(0, (current ?? 0) - config.lookBehindWords);
    for (let index = (current ?? 0) - 1; index >= from; index -= 1) {
      if (isWordAt(index)) {
        isRepeat = true;
        break;
      }
    }
    if (isRepeat) continue;
    // The latest words heard, found in a row further on: the reader left words out.
    const jump = findFurtherOn(recent, pageWords, next);
    if (jump !== null) {
      reread = next;
      current = jump + recent.length - 1;
      next = current + 1;
      misheard = false;
      continue;
    }
    // Only a clearly other word is evidence; a close or partial word is waited on.
    if (!isClearlyOtherWord(word, pageWords[next] ?? '')) continue;
    misheard = true;
    reread = next;
  }
  return changed ? { next, current, reread, misheard, recent } : state;
}

/** Where `recent` is said in a row after the word after `next`, or null. */
function findFurtherOn(
  recent: readonly string[],
  pageWords: readonly string[],
  next: number,
): number | null {
  const config = RECITATION_FOLLOW_CONFIG;
  if (recent.length < config.jumpConfirmationWords) return null;
  const last = Math.min(pageWords.length - recent.length, next + config.jumpAheadWords);
  for (let start = next + 2; start <= last; start += 1) {
    if (recent.every((word, offset) => isSameWordHeard(word, pageWords[start + offset] ?? ''))) {
      return start;
    }
  }
  return null;
}

/**
 * What the screen shows while a reading is not confirmed yet (D68): the words of the latest
 * reading (`SpeechActivity.partial`) light the words they reach, but they never make a word red,
 * and the state itself does not move: the next reading may change them.
 */
export function previewRecitation(
  state: FollowState,
  pageWords: readonly string[],
  unconfirmed: readonly string[],
): FollowState {
  if (unconfirmed.length === 0) return state;
  const ahead = followRecitation(state, pageWords, unconfirmed);
  if (ahead.next <= state.next) return state;
  return { ...ahead, reread: state.reread };
}
