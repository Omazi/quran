/**
 * Following a recitation word by word on a page of the mushaf (docs/design/voix.png): which
 * word was just recited, which comes next, and which word to read again.
 *
 * A pure function over the words of the page as the data writes them and the words the speech
 * engine heard. Both are compared as the passage search compares them (`isSameWordHeard`: the
 * Uthmani script and the engine's plain spelling meet, a little transcription noise is allowed),
 * because a word marked to read again by mistake is worse than a mistake missed
 * (docs/specs/recognition.md). The rules (D68, D70, measured on the voice and follow benches):
 * - the word expected, or the one after it, moves the place on; a word passed over is red only if a
 *   clearly other word was heard in its place (the engine drops words: that is no mistake);
 * - a word close to the expected one (the engine's spelling, or a part of it) moves the place on
 *   too, never red, and so do two words read as one (idgham);
 * - a clearly other word is evidence of a mistake only if it is a word of the Quran, its letters
 *   are not a piece of the expected words around it (the reading cut them elsewhere), and the
 *   reading is understood (a word matched the text among the last few): the engine makes up words
 *   from what it hears badly, and a made-up word proves nothing (`isEvidenceOfMistake`);
 * - the isti'adha and the basmala before the first word, and words already recited said again (a
 *   run at the verse), are never mistakes;
 * - three heard words in a row found further on (a verse left out) move the place there: the first
 *   word left out is red, as the owner wants a mistake shown while the recitation goes on.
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
  isRepeatedBefore,
  letterCount,
  RECOGNITION_CONFIG,
  isSameWordHeard,
  normalizeArabic,
} from '../recognition';

export const RECITATION_FOLLOW_CONFIG = Object.freeze({
  /** Words already recited that a word heard may repeat without being a mistake: a run at the verse. */
  lookBehindWords: 10,
  /**
   * Further back, up to this many words (the longest verse, 2:282, has 128), words recited said
   * again in a run (the word heard before being the word before it there) are not a mistake
   * either: the reader says the verse before again (D70).
   */
  lookBehindRunWords: 130,
  /**
   * A word to read again stays red while the reader goes on, this many words past it, unless it is
   * said again (D70: it was cleared by the very next word, often given in the same batch, and a
   * real mistake was never shown).
   */
  rereadStaysWords: 4,
  /** Heard words in a row that must be found further on before the place jumps there. */
  jumpConfirmationWords: 3,
  /** How far ahead those words are looked for: a long verse or two (2:282 has 128 words). */
  jumpAheadWords: 80,
  /**
   * A jump marks the first word left out red only when it leaves out at least this many words
   * (D70): Whisper drops two words now and then (« ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ » of a basmala in noise,
   * measured), and a verse left out is longer.
   */
  jumpRedMinWords: 3,
  /**
   * A word heard is evidence of a mistake only while the reading is understood: at most this many
   * words heard since the last one that matched the text, this one included (D70). Past it, the engine is writing
   * what it cannot understand (a telephone, a noisy room), and nothing it writes makes a word red.
   */
  maxWordsSinceMatch: 2,
  /** Expected words after the awaited one whose letters may explain a heard word (D70). */
  explainAheadWords: 2,
});

/** What the follow needs to know beyond the page (D70). */
export interface FollowOptions {
  /**
   * True when a heard word is one word of the Quran (`isQuranWord` of the data layer). Another
   * word said in place of the right one is one; a word the engine made up is not, and is never
   * evidence of a mistake. Without it, every word counts as a word of the Quran.
   */
  readonly isQuranWord?: (word: string) => boolean;
}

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
  /** Words heard since the last one that matched the text (D70). */
  readonly sinceMatch: number;
}

/** Before the word at `from`: nothing recited, nothing to read again. */
export function startFollowing(from: number): FollowState {
  if (!Number.isInteger(from) || from < 0) {
    throw new RangeError(`A recitation starts at a word index of 0 or more, got ${from}`);
  }
  return { next: from, current: null, reread: null, misheard: false, recent: [], sinceMatch: 0 };
}

function hasLetters(word: string): boolean {
  return normalizeArabic(word).length > 0;
}

/** At least two letters: a lone letter the engine writes is part of too many words. */
function isLongEnough(word: string): boolean {
  return normalizeArabic(word).join('').length >= 2;
}

const EVERY_WORD = () => true;

/**
 * The state after the engine heard `heard`, in order. `pageWords` are the words of the page as
 * the data layer gives them; they are only compared, never changed.
 */
export function followRecitation(
  state: FollowState,
  pageWords: readonly string[],
  heard: readonly string[],
  options: FollowOptions = {},
): FollowState {
  if (state.next > pageWords.length) {
    throw new RangeError(`Word ${state.next} is past the ${pageWords.length} words of the page`);
  }
  const config = RECITATION_FOLLOW_CONFIG;
  const isQuranWord = options.isQuranWord ?? EVERY_WORD;
  let { next, current, reread, misheard, sinceMatch } = state;
  let recent = state.recent;
  let changed = false;
  for (const said of heard) {
    const word = foldHeldVowels(said);
    if (!hasLetters(word) || next >= pageWords.length) continue;
    changed = true;
    recent = [...recent, word].slice(-config.jumpConfirmationWords);
    const isWordAt = (index: number) =>
      index >= 0 && index < pageWords.length && isSameWordHeard(word, pageWords[index] ?? '');
    const moveTo = (index: number) => {
      current = index;
      next = index + 1;
      misheard = false;
      sinceMatch = 0;
      // The reminder has done its work once the reader is a few words past it.
      if (reread !== null && index - reread > config.rereadStaysWords) reread = null;
    };
    if (isWordAt(next)) {
      // The word misread is now recited: the reminder has done its work.
      if (reread === next) reread = null;
      moveTo(next);
      continue;
    }
    if (isWordAt(next + 1)) {
      // A word passed over: red only if another word was said in its place, alone (with words
      // the engine made up around it, the engine was lost: no proof).
      const suspect = recent.length >= 2 ? recent[recent.length - 2]! : '';
      if (
        misheard &&
        sinceMatch === 1 &&
        letterCount(suspect) >= RECOGNITION_CONFIG.minLoneEvidenceLetters
      ) {
        reread = next;
      }
      moveTo(next + 1);
      continue;
    }
    // Two words said as one (idgham, a quick reading): « مِنَ ٱلنَّاسِ » read « مِنَّاسِ ».
    if (next + 1 < pageWords.length && isMergedPair(word, pageWords[next]!, pageWords[next + 1]!)) {
      if (reread === next) reread = null;
      moveTo(next + 1);
      continue;
    }
    // The reader said the word again, or the engine gave it twice, or the rest of it.
    if (current !== null && (isWordAt(current) || isPieceOfWord(word, pageWords[current]!))) {
      sinceMatch = 0;
      continue;
    }
    // What a reader says before reciting.
    if (current === null && isOpeningFormulaWord(word)) continue;
    // A run at the verse: words already recited, said again.
    let repeated = -1;
    const from = Math.max(0, (current ?? 0) - config.lookBehindWords);
    for (let index = (current ?? 0) - 1; index >= from && repeated < 0; index -= 1) {
      if (isWordAt(index)) repeated = index;
    }
    // Further back, only as a run: the verse before said again.
    const previousHeard = recent.length >= 2 ? recent[recent.length - 2]! : null;
    const farthest = Math.max(0, (current ?? 0) - config.lookBehindRunWords);
    for (let index = from - 1; index >= Math.max(1, farthest) && repeated < 0; index -= 1) {
      if (
        previousHeard !== null &&
        isWordAt(index) &&
        isSameWordHeard(previousHeard, pageWords[index - 1] ?? '')
      ) {
        repeated = index;
      }
    }
    if (repeated >= 0) {
      // A word to read again, said again: corrected.
      if (repeated === reread) reread = null;
      sinceMatch = 0;
      misheard = false;
      continue;
    }
    // The latest words heard, found in a row further on: the reader left words out.
    const jump = findFurtherOn(recent, pageWords, next);
    if (jump !== null) {
      // A phrase the text says twice, written once by Whisper, is no word left out (D70).
      const leftOut = next;
      moveTo(jump + recent.length - 1);
      if (
        jump - leftOut >= config.jumpRedMinWords &&
        !isRepeatedBefore(pageWords, leftOut, jump, config.lookBehindRunWords)
      ) {
        reread = leftOut;
      }
      continue;
    }
    if (current !== null && isLongEnough(word)) {
      // A word close to the expected one: the engine's spelling of it, or a part of it (D70). It
      // moves the place on, so that the words after it are compared with the words after it.
      // After words the engine made up (they stood for the words in between), a word close to
      // one of the next few moves the place there.
      const reach = sinceMatch === 0 ? 0 : Math.min(sinceMatch + 1, config.maxWordsSinceMatch + 1);
      let found = -1;
      for (let ahead = 0; ahead <= reach && found < 0; ahead += 1) {
        const index = next + ahead;
        if (index >= pageWords.length) break;
        if (
          ahead === 0
            ? isCloseToWord(word, pageWords[index]!)
            : isWordAt(index) || isCloseToWord(word, pageWords[index]!)
        ) {
          found = index;
        }
      }
      if (found >= 0) {
        // Close is not proof: no red, even after a suspicious word.
        if (reread === next) reread = null;
        moveTo(found);
        continue;
      }
    }
    sinceMatch += 1;
    const previous = recent.length >= 2 ? recent[recent.length - 2] : undefined;
    const around =
      current === null ? [] : pageWords.slice(current, next + 1 + config.explainAheadWords);
    if (misheard && previous !== undefined && isPairExplainedByNeighbours(previous, word, around)) {
      // The suspicious word and this one are one word the reading cut in two.
      misheard = false;
      continue;
    }
    // Made-up words since the last match: the engine is lost, what it writes proves nothing.
    const lost = sinceMatch > 1 && !misheard;
    if (
      !lost &&
      isEvidenceOfMistake(word, pageWords, current, next, sinceMatch, isQuranWord, previous)
    ) {
      // One word is a suspicion; the word is red when a second proves it, or when the reader goes
      // on with the next word (it was said in its place), as Le prof's rule.
      if (misheard) reread = next;
      misheard = true;
    } else {
      // A made-up word after a suspicious one: the engine was lost there too, no proof.
      misheard = false;
    }
  }
  return changed ? { next, current, reread, misheard, recent, sinceMatch } : state;
}

/**
 * A heard word that is clearly another word than the expected one is evidence of a mistake only
 * when the reading is understood (a word matched the text lately), the word is a word of the
 * Quran, and its letters are not a piece of the expected words around it (D70).
 */
function isEvidenceOfMistake(
  word: string,
  pageWords: readonly string[],
  current: number | null,
  next: number,
  sinceMatch: number,
  isQuranWord: (word: string) => boolean,
  previous: string | undefined,
): boolean {
  const config = RECITATION_FOLLOW_CONFIG;
  if (current === null || sinceMatch > config.maxWordsSinceMatch) return false;
  if (letterCount(word) < RECOGNITION_CONFIG.minEvidenceLetters) return false;
  if (!isClearlyOtherWord(word, pageWords[next] ?? '')) return false;
  if (!isQuranWord(word)) return false;
  const around = pageWords.slice(current, next + 1 + config.explainAheadWords);
  // A whole word from further on: the reader is there, the engine dropped the words between
  // (D68: words further on are never a mistake). No proof.
  if (around.slice(next + 1 - current).some((each) => isSameWordHeard(word, each))) return false;
  return !isExplainedByNeighbours(word, around, previous);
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
  options: FollowOptions = {},
): FollowState {
  if (unconfirmed.length === 0) return state;
  const ahead = followRecitation(state, pageWords, unconfirmed, options);
  if (ahead.next <= state.next) return state;
  return { ...ahead, reread: state.reread };
}
