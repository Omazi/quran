/**
 * Public API of the recognition module (text only, no audio). Everything else in this
 * folder is private. See docs/specs/recognition.md and ./README.md.
 */
export { RECOGNITION_CONFIG } from './config';
export { isClearlyOtherWord, isSameWordHeard } from './comparable-word';
export { isOpeningFormulaWord } from './opening-formulas';
export {
  createQuranWordBook,
  foldHeldVowels,
  isCloseToWord,
  isExplainedByNeighbours,
  isMergedPair,
  isPairExplainedByNeighbours,
  isPieceOfWord,
  isRepeatedBefore,
  letterCount,
  isSplitWord,
} from './heard-evidence';
export { createFollowSession } from './follow-session';
export { normalizeArabic, toAccentKey } from './normalize';
export { createVerseIndex } from './verse-index';
export type {
  FollowSession,
  FollowSnapshot,
  NotFoundReason,
  PassageCandidate,
  SearchLimits,
  SearchOptions,
  SearchResult,
  VerseIndex,
  VerseText,
  WordRef,
  WordStatus,
} from './types';
