/**
 * Public API of the memorization module ("le prof", docs/ROADMAP.md): the exercises of the path,
 * their distractors, and the rules of the recital by heart. Pure functions over the Quran text
 * handed over: nothing here writes Quran text, it only hides, cuts and shuffles it.
 * Everything else in this folder is private. Rules and mockup: docs/design/le-prof/.
 */
export { MEMORIZE_CONFIG } from './config';
export { pickDistractorWords } from './distractors';
export type { DistractorRequest } from './distractors';
export {
  buildContinuationExercise,
  buildGapExercise,
  buildWhichVerseExercise,
  judgeSpokenContinuation,
  spokenContinuationReached,
} from './exercises';
export type {
  ContinuationExercise,
  GapExercise,
  SpokenJudgeOptions,
  SpokenVerdict,
  WhichVerseExercise,
} from './exercises';
export { MEMORIZE_STEPS, openSteps, scoreOf } from './path';
export type { MemorizeStep, StepScores } from './path';
export { createSeededRandom, shuffled } from './random';
export {
  firstLetterShare,
  hearRecital,
  noteSilence,
  previewRecital,
  recitalSilence,
  startRecital,
  summarizeRecital,
} from './recital';
export type {
  RecitalCue,
  RecitalHint,
  RecitalMark,
  RecitalOptions,
  RecitalSilence,
  RecitalState,
  RecitalSummary,
} from './recital';
export type { RandomSource, SurahText } from './types';
export {
  EMPTY_PROGRESS,
  parseProgress,
  recordStepScore,
  serializeProgress,
  stepScoresOf,
} from './progress';
export type { MemorizeProgress } from './progress';
