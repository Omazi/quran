/**
 * Tunable numbers of the memorization module, each with the reason for its value. None has
 * been tried with real people yet: expect to revisit them after the first tests on a phone.
 */
export const MEMORIZE_CONFIG = Object.freeze({
  // ---- Choices ------------------------------------------------------------------------------

  /** Choices offered for a gap, a continuation or a verse: the answer and three others. */
  choiceCount: 4,

  /**
   * A distractor of a length within this many letters of the answer looks plausible: a word of
   * three letters next to one of ten gives the answer away by its size alone.
   */
  distractorLetterTolerance: 2,

  /**
   * A gap is cut in a word of at least this many letters when the verse has one: a particle of
   * one or two letters (و، في، من) tests grammar more than memory.
   */
  minGapLetters: 3,

  /**
   * The continuation asks for the next words of the verse, not its whole rest (owner, 27 November
   * 2026): 2 to 4 words, so that a long verse does not give its answer away by its length.
   */
  continuationMinWords: 2,
  continuationMaxWords: 4,

  // ---- Recital by heart -----------------------------------------------------------------------

  /**
   * Silence before the first letter of the expected word fades in. Three seconds is a long
   * breath in a recitation: past it the reader is searching, not breathing.
   */
  firstLetterAfterMs: 3000,

  /** Silence before the whole expected word fades in, faintly. The word then counts as helped. */
  wholeWordAfterMs: 7000,

  /**
   * A clearly wrong word followed by this much silence: the reader said it and stops, waiting.
   * The right word then appears in red. Shorter than the first-letter hint, so that a reader who
   * is sure of a wrong word is corrected before being hinted.
   */
  mistakeAfterSilenceMs: 1500,

  /**
   * Clearly wrong words heard in a row at the same place before the right word appears in red,
   * without waiting for a silence. One alone could be the engine mishearing; two in a row,
   * with nothing that matches, means the reader has lost the thread.
   */
  wrongWordsForMistake: 2,

  /**
   * Words heard further on, in order, before the word in between counts as passed over. One
   * word could be a coincidence (short words recur); two in order cannot.
   */
  wordsAheadToPassOver: 2,

  /**
   * Revealed words a heard word may repeat without counting as wrong: readers often take a run
   * at a verse again from its beginning (the longest verse of a short surah has 9 words).
   */
  repeatLookBehindWords: 10,

  /**
   * Further back, up to this many words (the longest verse, 2:282, has 128), revealed words said
   * again in a run are not wrong either (D70): the reader says the verse before again.
   */
  repeatRunLookBehindWords: 130,

  /**
   * A heard word is evidence of a mistake only while the reading is understood: at most this
   * many words heard since the last one that matched the text, this one included (D70). Past
   * it, the engine writes what it cannot understand, and nothing it writes makes a word red.
   */
  maxWordsSinceMatch: 2,

  /** A recital is "held" (the surah is known) from this share of words recited unaided. */
  heldMinScore: 0.9,

  // ---- The path -----------------------------------------------------------------------------

  /** Score of a step from which the next step opens. */
  passScore: 0.8,

  /** Share of the letters of a word shown as its "first letter" hint: never less, never more. */
  hintMinShare: 0.2,
  hintMaxShare: 0.5,
});
