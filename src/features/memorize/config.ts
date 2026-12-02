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
  /**
   * A word appears, on the blank page of the recital and out of the mist of a round (ui-award,
   * direction.md › « Les mots sortent de la brume » : 0.3 s per word, D96; was 460 ms), with the
   * `out` curve and a rise of a few points; with Reduce Motion, a plain fade of 180 ms.
   */
  revealMs: 300,
  reducedRevealMs: 180,
  wordRise: 4,
  /** Words that leave the mist together (a right choice) follow each other by this much. */
  mistStaggerMs: 70,
  /**
   * The mist over a word not said yet (ui-award `.vcard .q .hid`, a blur of 9 points at 0.4): a
   * soft ellipse of ink, `mistPeak` dark at its heart and clear at its rim, as tall as `mistHeightEm`
   * of the text size. It hides the word; it does not draw it. It lifts as it clears (`mistLift`).
   */
  mistPeak: 0.2,
  mistHeightEm: 1.2,
  mistLift: 1.12,
  /** The gold rim of the verse card (ui-award `.vcard`: gold at 0.4, half a point). */
  cardRimOpacity: 0.45,
  /** The verse mark of a round, waiting at the end of the verse until the answer is found. */
  waitingMarkOpacity: 0.25,
  /**
   * The bilan of the recital writes itself, line after line, as the page did (« le bilan est une
   * page blanche qui s'écrit », D96): one line every `endLineStaggerMs`, each over `revealMs`.
   */
  endLineStaggerMs: 140,
  /** The path (ui-award `.step .dot`): a station's dot, 33 points across, in a 44-point column. */
  pathDot: 33,
  pathDotRing: 2,
  pathHalo: 5,
  /** The round of the stop button in the listening bars (the mockup's `.listenbar .stop`). */
  barStop: 52,
  barStopSquare: 16,
  barMinHeight: 76,
  /** Where the invitation to recite sits on the blank page, from the top of the page. */
  inviteTop: 200,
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
