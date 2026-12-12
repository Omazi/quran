/**
 * Settings of the reader (docs/specs/reader.md). Every number here is named and explained, as the
 * architecture asks (docs/ARCHITECTURE.md, "Règles transverses").
 */
export const READER_CONFIG = Object.freeze({
  /**
   * The time a page asks before it counts (spec 3; owner's decision of 25 November 2026): this
   * many seconds per word of that page of the mushaf, never less than the minimum, so that the
   * short pages count too (`requiredReadingSeconds` in the khatm module). The words of a page are
   * those of its verses in the Uthmani text: 29 on page 1, 129 for the median page (about 26
   * seconds), 161 at most (about 32 seconds). The time adds up across stays until it is reached.
   */
  readingTime: { secondsPerWord: 0.2, minimumSeconds: 8 },

  /**
   * The water thread in the margin of each page (validated mockup of 27 November 2026, shots 20 to
   * 22; it replaces the water line under the title): how long its fill takes to follow a new value,
   * and, with Reduce Motion, the number of still steps it moves by (the rule of the water line it
   * replaces, spec 3). How long the light that runs down a filling thread takes to pass (the
   * mockup's `flow`, 1.6 s, its light at 80 %), and how pale a thread is once its page counted
   * (the mockup's 45 %).
   */
  thread: {
    followMs: 900,
    reducedMotionSteps: 3,
    flowMs: 1600,
    flowOpacity: 0.8,
    /** A page counted keeps its water in sight, calmer (D91: the thread stays visible). */
    doneOpacity: 0.6,
  },

  /**
   * The drop that falls from the end of a page's thread into the glass pill when the page counts,
   * as the validated mockup times it (`js/fx.js`, `drop()`): it forms at the end of the thread with
   * an overshoot (380 ms, the curve (0.34, 1.56, 0.64, 1)), waits a moment, then falls with gravity
   * (distance grows with the square of time: a slow start that speeds up), then a few droplets
   * splash where it lands, fast then slowing. It stretches with its speed, up to 55 % longer. The
   * fall was 620 ms plus 0.45 ms per point (at most 400 more) in the mockup; the owner found it too
   * fast on his iPhone (28 November 2026), so it now takes 1 000 ms plus 0.7 ms per point, at most
   * 600 more: about 1.1 s in the reader, 1.4 s on Accueil. Shared by both drops. The stretch keeps
   * its rate per point of speed: a slower drop is a little less stretched (about 12 % at the
   * shortest reader fall instead of 19 %), as a slower drop should be.
   */
  drop: {
    formMs: 380,
    holdMs: 90,
    fallBaseMs: 1000,
    fallMsPerPoint: 0.7,
    fallExtraMaxMs: 600,
    maxStretch: 0.55,
    stretchPerPointPerFrame: 0.04,
    /** The drop starts at least this far above the pill, as in the mockup (`H - 240`). */
    minimumFallPoints: 96,
    splashMs: 520,
    splashDroplets: 6,
    /**
     * The reader's drop follows the finger before its page counts (owner's decision of 29 November
     * 2026, D65; Accueil's drop does not). While the end of a page that will count when it comes on
     * screen is less than `rampScreens` of a screen below it, the scroll alone drives the drop
     * (gestures › Track phase: 1:1, no easing, no duration): over the first `formShare` of that
     * way it beads on the page's thread, over the rest it slides `travelShare` of its fall toward
     * the pill; scrolling back undoes both. Past the screen's edge, while the page has not counted
     * yet (a fast scroll, D41), it goes on with a growing resistance, never past `overshootShare`
     * of what is left (apple-design › Rubber-banding, its constant 0.55). Once the page counts, the
     * existing gravity finishes the fall from where the drop is, at the speed it had
     * (apple-design › Velocity handoff): the speed is smoothed over `velocitySmoothingMs`, forgotten
     * when the last scroll event is older than `staleVelocityMs`, and never more than
     * `maxHandoffSpeedRatio` times the speed the time-based fall lands with. The stretch with speed
     * and the scale left from forming come in over `blendMs`. A drop that will not land (its page
     * did not count) shrinks away in `presenceMs` (animate › Easing and duration: under 300 ms, a
     * strong ease-out). Judgment for the shares, to feel on an iPhone.
     */
    scroll: {
      rampScreens: 0.25,
      formShare: 0.5,
      travelShare: 0.4,
      overshootShare: 0.5,
      rubberConstant: 0.55,
      velocitySmoothingMs: 48,
      staleVelocityMs: 100,
      maxHandoffSpeedRatio: 2,
      blendMs: 120,
      presenceMs: 200,
    },
  },

  /**
   * The glass pill the drop falls into (shots 21, 22), at the bottom above the controls: the
   * owner's decision of 27 November 2026, where the drop falls the way water falls. How long it stays
   * once the drop has landed: 4 s, the time of the pill it replaces (deviation 64), where the
   * mockup waits 2.4 s, short for two lines read with VoiceOver or at a large text size. Its small
   * bounce when the drop lands (the mockup's 420 ms to 106 %, curve (0.34, 1.56, 0.64, 1)).
   */
  /**
   * The text size panel fades in and out (the mockup's 220 ms), and the day's counter fades its new
   * number in when a drop lands (the mockup's 420 ms). Without movement with Reduce Motion: the
   * panel appears, the counter's number still fades (a fade is no movement; D65).
   */
  sizePanelMs: 220,
  counterMs: 420,
  /**
   * From this text size factor (Dynamic Type, about « Extra large » and up) the bottom bar puts
   * the day's counter on its own row above the two buttons, so no word is cut (D83).
   */
  stackBarFontScale: 1.3,
  /** How long the « Bientôt » notice of « Écouter » stays on the screen, in milliseconds. */
  soonNoticeMs: 4000,

  /**
   * What the reader says once (« le reste se découvre dans l'appli », D114). The sheet « Tu lis
   * l'arabe ? » comes `sheetDelayMs` after the page is drawn, so that it is laid over a page that is
   * there; and it closes `chosenCloseMs` after an answer, long enough to see the radio filled and
   * the page change behind it. The bubble on « Réciter » comes `bubbleDelayMs` after the page
   * counted and the drop has landed, and leaves by itself after `bubbleVisibleMs` (it stays for a
   * screen reader, which needs the time to reach it).
   */
  discoveries: {
    sheetDelayMs: 700,
    chosenCloseMs: 900,
    bubbleDelayMs: 1500,
    bubbleVisibleMs: 10000,
    /**
     * « Touche le numéro d'un verset pour le comprendre. » stays six seconds (D146, the owner's
     * answer of 11 December 2026): one short line, read twice over, and gone.
     */
    verseBubbleVisibleMs: 6000,
    // The bubble fades in and out: opacity only, a little longer with Reduce Motion (a message
    // that appears needs no travel).
    bubbleFadeMs: 160,
    bubbleReducedFadeMs: 220,
    /**
     * The point under the bubble, toward « Réciter » (mockup `decouverte-voix`, `.tip::after`: a
     * 16-point square turned a quarter, 7 points out under the bubble; D120).
     */
    bubblePointer: { width: 16, height: 7 },
  },

  dropPill: {
    visibleSeconds: 4,
    bounceMs: 420,
    bounceScale: 1.06,
  },

  /**
   * Past this speed, in screens per second, the text is flung, not read: no time counts and no
   * edge is "seen" (spec 3, D41). A reader moves the text a few lines at a time, well under one
   * screen a second; a fling starts at several screens a second. Judgment, no skill sets it: to
   * check on an iPhone.
   */
  flingScreensPerSecond: 1.5,

  /**
   * How often the reader looks at the screen while nothing moves, in seconds: a page read without
   * scrolling still counts when its time is up, and the pill says so. Cheap: one pure function.
   */
  trackingTickSeconds: 1,

  /**
   * The light of the word being recited (D146, mockup `lecteur-v2`, planche 2 A). The pool is laid
   * by the text engine as the word's own shadow, so it follows the word wherever the justified
   * line puts it and costs no view and no measure (`verse-words.tsx`).
   *
   * - `glowReachEm`: how far the light reaches around the word, as a share of the text size, so
   *   it grows with Dynamic Type and the reader's own size. Half the text size is the mockup's
   *   pool at its text size (26 points, 13 points of light), and it dies out well before the line
   *   above and below (the line is 2.15 times the text size, `listeningShape.followLineHeightEm`).
   * - `trailShares`: **the wake** (question 2 of the mockup's `questions.md`, not settled by the
   *   owner yet). How much of that light each word said just before keeps, strongest first.
   *   This single list rules the whole wake: `[0.4, 0.15]` is the two words of recommendation A,
   *   `[0.4]` leaves one, `[]` leaves none — nothing else in the app has to change.
   */
  recitedLight: {
    glowReachEm: 0.5,
    trailShares: [0.4, 0.15],
  },

  /**
   * The reading line, as a share of the visible text from its top: the bar names the surah and
   * page under it, and the page to resume is that page. A third down is where the eyes rest while
   * scrolling text; quran.com's reading mode follows the band between its bar and 70 % of the
   * screen (docs/specs/reader.md, comparison). Judgment.
   */
  readingLineRatio: 1 / 3,

  /**
   * The entrance of the glass pill of the drop: the system's snappy spring (animation-patterns,
   * core-animations.md › Spring Presets: `.snappy` is 0.3 s with a bounce of 0.15, so a damping
   * ratio of 0.85), from this scale and transparent to its size and opaque. Brief and tied to the
   * page that counted (motion.md › Aim for brevity and precision in feedback animations). With
   * Reduce Motion it simply appears (spec 3).
   */
  feedbackEntrance: { durationMs: 300, dampingRatio: 0.85, fromScale: 0.96 },

  /**
   * The reader's own text size control (D41), on top of the phone's text size, which the Quran
   * text follows anyway (typography.md › Supporting Dynamic Type). One factor per step of the
   * store's `READER_TEXT_SIZE_RANGE`; the first launch is on the factor 1. One step smaller for a
   * reader who wants more text per screen, three larger ones for a reader who wants the marks
   * bigger without changing every app. Judgment, in the spirit of reading apps' "Aa" control.
   */
  textSizeScales: [0.85, 1, 1.2, 1.4, 1.65],

  /**
   * Verses are justified, like a printed page, while a line of the sheet holds at least this many
   * em at the size the text is drawn (D148, `sheet-measure.ts`); fewer, they are aligned to the
   * right edge (the start of Arabic): with four or five words a line, justified Arabic without
   * kashida opens wide holes between words (seen on the web screenshots at the largest step).
   * The limit the reader had before D148, in em: 26 × 1.2 points on a 333-point line, 10.7 em.
   * Judgment, after typography.md › Ensuring legibility.
   */
  justifyMinEmPerLine: 10.5,

  /**
   * The surah header in the scroll, the framed gold title of the validated mockup of 27 November
   * 2026 (`.rd-head .frame`: a 54-point frame, a 30-point name over a 25-point text): the frame is
   * at least this many times the line height of the text tall, the name this share of the text size,
   * and its inner rule at 70 %.
   */
  surahHeader: { heightInLines: 1.15, nameScale: 1.2, innerRuleOpacity: 0.7 },

  /**
   * Following a recitation (spec 3b): how many pages of words the voice is followed on at a time,
   * how close to their end more are added, and how long a silence ends the listening (no word
   * heard). The scroll keeps the current line at the reading line; with Reduce Motion it jumps a
   * line at a time instead of gliding. Judgment, to try on an iPhone.
   */
  follow: { pagesAhead: 3, extendWithinWords: 60, silenceSeconds: 20 },

  /**
   * The list of pages: how many sections are added above the first one when the reader nears the
   * top (the list opens on the page asked and grows upwards on demand), how many sections it
   * renders first, and how many screens it keeps drawn around the visible one (FlatList
   * `windowSize`: 5 is two screens above and two below). Enough to scroll smoothly without holding
   * the 604 pages; to measure on an iPhone X.
   */
  list: { pagesAddedAbove: 10, initialSections: 3, windowSize: 7, nearTopScreens: 1 },

  /**
   * Height of the system navigation bar on an iPhone in portrait, which floats over the top of
   * an empty reader: React Navigation's own table (`getDefaultHeaderHeight`). Elsewhere,
   * Material's top app bar. Not verified on iOS 26.
   */
  navigationBarHeight: { ios: 44, default: 64 },

  /**
   * The surah a search with no result gives as an example of what to type (writing.md › Provide
   * clear next steps): Al-Kahf, a name most readers know, short in every language. Judgment.
   */
  searchExampleSurah: 18,

  /** Words of the verse a juz starts with that its header shows, in the Quran font. Judgment. */
  juzOpeningWords: 3,

  /**
   * The phonetics (D58). `cacheVerses`: verses whose Latin words are kept (`createLatinMemory`):
   * 7 sections drawn around the screen hold about 70 verses at most on the densest pages, the
   * word sheet asks for one more; 400 leaves room for a fast scroll and stays under a few hundred
   * kilobytes. The sizes and inks follow the validated mockup (planche-fr.jpg): the Latin line
   * under a verse at 15/22.5 (`.ph`), the Latin alone at 19/29.5 (`.mode-ph .vb .ph`), under the
   * basmala at 14, or 16 alone (`.vb.bas .ph`); the other
   * verses at 38 % while a word's sheet is open (`.word-mode`); the words still to recite at 42 %
   * in the Latin line (`.listening .pw`).
   */
  phonetics: {
    cacheVerses: 400,
    lineSize: 15,
    lineHeight: 22.5,
    aloneSize: 19,
    aloneHeight: 29.5,
    basmalaSize: 14,
    basmalaAloneSize: 16,
    otherVersesOpacity: 0.38,
    upcomingOpacity: 0.42,
    sheetArabicSize: 44,
    sheetLatinSize: 30,
  },
});
