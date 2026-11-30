/**
 * Settings of the memorization screens (docs/design/le-prof, approved by the owner on 27 November
 * 2026). The rules themselves are in `src/domain/memorize` (MEMORIZE_CONFIG).
 */
export const MEMORIZE_SCREEN_CONFIG = Object.freeze({
  /** Where the best scores are kept on the device. */
  storageKey: 'memorize.progress.v1',
  /** The short surahs offered "to begin": Al-Fatiha, then the last of the Quran, then Al-Mulk. */
  starterSurahs: [1, 103, 108, 110, 112, 97, 113, 114, 107, 67],
  /**
   * The words a gap's distractors may also come from when the surah has too few: the first
   * verses of the next surah (the mockup used Al-Baqarah 1-5 for Al-Fatiha).
   */
  elsewhereVerses: 5,
  /** Size of the Quran text in the exercises and the recital (the mockup: 31 and 27 points). */
  exerciseTextSize: 30,
  recitalTextSize: 26,
  /** The surah cartouche of these screens: the mockup's 70-point frame, inner rule 50, name 26. */
  cartoucheHeight: 70,
  cartoucheInset: 5,
  cartoucheNameSize: 26,
  /** How long a right answer stays on screen before the next exercise. */
  nextExerciseDelayMs: 1100,
  /** A word appears (the mockup's ink: 460 ms, ease-out); with Reduce Motion, 180 ms. */
  revealMs: 460,
  reducedRevealMs: 180,
  /**
   * How long the continuation waits, once the voice has stopped and the engine has given every
   * word, before it judges an answer that is not right (D78: counted from the voice, which the
   * engine says stopped 0.4 s after the last voiced sound; before D78 it was counted from the
   * last words given, themselves a pause and a reading after the voice). A right answer never
   * waits for it.
   */
  spokenAnswerSilenceMs: 1600,
  /**
   * How long it listens, once the microphone is open, for a first word: then it stops and offers
   * the choices, rather than listening without end (the engine's own limit is ten minutes).
   */
  spokenAnswerFirstWordMs: 8000,
});
