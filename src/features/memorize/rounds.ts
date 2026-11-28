/**
 * The exercises of one round of a step, built from the surah's own text by the domain
 * (`src/domain/memorize`). A verse for which no exercise can be made honestly (too few words to
 * offer distractors) is left out rather than shown with a weak choice.
 */
import {
  buildContinuationExercise,
  buildGapExercise,
  buildWhichVerseExercise,
  createSeededRandom,
  type ContinuationExercise,
  type GapExercise,
  type MemorizeStep,
  type SurahText,
  type WhichVerseExercise,
} from '@/domain/memorize';

export type RoundExercise = GapExercise | ContinuationExercise | WhichVerseExercise;

function tryBuild<T>(build: () => T | null): T | null {
  try {
    return build();
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

/** The exercises of a round, one per verse, in the order of the surah. */
export function buildRound(
  step: MemorizeStep,
  surah: SurahText,
  seed: number,
  elsewhere: readonly string[],
): RoundExercise[] {
  const random = createSeededRandom(seed);
  const verses = surah.verses.map((_, index) => index + 1);
  const made = verses.map((verse): RoundExercise | null => {
    if (step === 'gaps') return tryBuild(() => buildGapExercise(surah, verse, random, elsewhere));
    if (step === 'continue') return tryBuild(() => buildContinuationExercise(surah, verse, random));
    if (step === 'which-verse')
      return tryBuild(() => buildWhichVerseExercise(surah, verse, random));
    return null;
  });
  return made.filter((exercise): exercise is RoundExercise => exercise !== null);
}

/** Share of exercises answered right at the first choice; 0 for an empty round. */
export function roundScore(firstChoiceRight: readonly boolean[]): number {
  if (firstChoiceRight.length === 0) return 0;
  return firstChoiceRight.filter(Boolean).length / firstChoiceRight.length;
}
