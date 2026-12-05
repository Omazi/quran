import { motion } from '@/ui';

/**
 * The choreography of the first launch, from the owner's chosen prototype
 * (docs/design/premier-lancement-voix/index.html, its `frame()` and `drawVoice()`). Every value
 * here is the prototype's; the comment names where it comes from. Sizes are in `voiceStoryLayout`
 * (src/ui), colours in the palette.
 *
 * Positions are in pages: 2.4 is 40 % of the way from the third page to the fourth. Times are in
 * milliseconds unless named in seconds.
 */
export const STORY_MOTION = {
  /**
   * The paging settle, after a swipe and after a step asked by VoiceOver, seeded with the finger's
   * speed: a response of 0.4 s and a damping ratio of 0.9 (stiffness (2π / 0.4)², damping
   * 2 × 0.9 × 2π / 0.4). The page is 95 % there 145 ms after a flick and still within 0.4 s, and
   * it passes its place by 2 points at most before resting: it lands, it does not creep (owner,
   * 28 November 2026; apple-design skill › Behavior over animation: bounce only when the gesture
   * carried momentum, response 0.3 to 0.4; the motion spec's §1 spring was critically damped with
   * a response of 0.45 s, which took 220 ms to the same 95 %). `story-clock.test.ts` checks it.
   */
  pagingSettle: { mass: 1, stiffness: 246.7, damping: 28.27 },
  /**
   * The scene's own pace (story-clock.ts): it walks to the page chosen in 0.8 s plus 0.15 s per
   * page of the story, 1.6 s at most, 1.3 s at least when the water comes back; it gathers and
   * sheds its speed over 0.22 s. Never the finger's pace (owner, 28 November 2026).
   */
  momentBaseS: 0.8,
  momentPerPageS: 0.15,
  momentMaxS: 1.6,
  momentRevivalS: 1.3,
  momentRampS: 0.22,
  /**
   * The short presentation (D113, mockup `planche-moments-fr.jpg`): on page 2 the garden grows
   * alone from the bare earth to the complete garden in 2.2 s, the caption counting with it; on
   * page 3 the water comes back at a touch in about 0.9 s (the mockup's proposal; the eleven pages
   * keep their 1.3 s).
   */
  growAloneS: 2.2,
  momentRevivalShortS: 0.9,
  /**
   * Page 3 of the short presentation (D113): the drop that waits over the dry garden falls in
   * 0.24 s at the touch, then the water comes back (the mockup's `revive()`).
   */
  dropFallMs: 240,
  /** The drop and the line under the words come in 0.4 s once the garden is dry (mockup). */
  dropShowMs: 400,
  /** The waiting drop breathes: 1.2 s each way (the mockup's `breathe 2.4s`). */
  dropBreathMs: 1200,
  /**
   * The words of page 3 become the revival's in 0.4 s (the old ones out over the first half, the
   * new in over the second); 0.3 s with Reduce Motion.
   */
  wordsSwapMs: 400,
  wordsSwapReducedMs: 300,
  /**
   * Several pages flicked in a row: when the page chosen is further than its own moment (the scene
   * is more than a page and a half of the story short of the state that page starts from: the
   * page before was left within a third of a second or so), the scene does not run through the
   * pages flicked past. It fades out (160 ms), is set on the state the page starts from, fades in
   * (220 ms) and plays that page's moment only (owner, 28 November 2026; apple-design skill ›
   * Reduced motion & accessibility: "fade big surfaces out during a large reposition and back in
   * once settled"). A page turned while the one before still plays is not far: the scene walks on.
   */
  sceneFarBy: 1.5,
  sceneFadeOutS: 0.16,
  /**
   * A page turned while the one before still plays: what is left of that page's moment is
   * finished in a quarter of a second (never slower than its own pace), without a jump, then the
   * new page's moment starts at its own pace (design review of 29 November 2026).
   */
  momentHurryS: 0.25,
  sceneFadeInS: 0.22,
  /**
   * The recited line on its clock: the line shown leaves in 160 ms, the next comes in 240 ms, its
   * words light at 4 a second once it is 60 % there.
   */
  verseLineOutS: 0.16,
  verseLineInS: 0.24,
  verseReadFrom: 0.6,
  verseWordsPerS: 4,
  /**
   * Depth as the pages pass (`parallaxShift`): the share of the finger's travel each layer of the
   * world takes. The words slide with the page (1), the title and the sentence trailing it by 6 %
   * and 14 % of the width a page away.
   */
  skyDepth: 0.05,
  gardenDepth: 0.1,
  lineDepth: 0.16,
  titleTrail: 0.06,
  textTrail: 0.14,
  /** With "reduce motion" a page's words fade out by the middle of the way, the next ones in. */
  reducedFadeRate: 2,
  /**
   * A page's sound and tick are played once it has been the page chosen for 150 ms: flicked
   * through, a page is silent (apple-design skill › Multimodal feedback: utility).
   */
  settledFeedbackMs: 150,
  /**
   * What a stage adds rises a little past its place and comes back (`softSpring`): the "back"
   * constant 1.04 passes the end by 4 % of the way, a point of the 26 it rises.
   */
  riseBack: 1.04,
  /**
   * The horizontal pages (owner, 27 November 2026; maquette-wow MOTION-SPEC.md §4): a page's
   * content fades as `1 − 1.1 × distance` while it slides; the swipe hint's arrow swings over
   * 1.8 s.
   */
  pageFadeRate: 1.1,
  swipeHintLoopMs: 1800,
  /** A page's own visual leaves before the next one arrives (`presence`): 1 / 1.85 of a page. */
  presenceRate: 1.85,
  /** The garden picture of the next stage settles over the last 28 % of the way (`gardenShow`). */
  settleFrom: 0.72,
  /** What a new stage adds rises over the first 80 % of the way and is whole at 40 %. */
  riseSpan: 0.8,
  riseFade: 0.4,
  /** Its height starts at 90 % (`scaleY(.9 + .1 * …)`). */
  riseScaleFrom: 0.9,
  /** The arrival (motion spec §2), each on the 0.9 s spring: the garden at once, the line 160 ms later, the thread 250, the title 320, the sentence 420, the dots 600, the hint 900. */
  introLineDelayMs: 160,
  introCopyDelayMs: 320,
  introTextDelayMs: 420,
  introDotsDelayMs: 600,
  introHintDelayMs: 900,
  introWaveDelayMs: 250,
  /** The hint to swipe fades out over the first third of a page. */
  hintRate: 3,
  /**
   * The voice. Its level comes from the finger's speed (the faster, the louder), from the
   * demonstrations' simulated reciter, and at rest it still breathes (`idle`).
   */
  speedSmoothing: 14,
  speedGain: 0.85,
  speedRise: 22,
  speedFall: 3.5,
  pulseDecayPerFrame: 0.945,
  levelRise: 24,
  /** A breath of voice at each word of the voice page (`pulse(.16 + rand × .08)`). */
  wordPulse: 0.16,
  wordPulseRange: 0.08,
  /** The reciter heard on the listening page: 3.6 bursts a second, each 50 % to 100 %. */
  listeningPulsesPerS: 3.6,
  listeningPulse: 0.5,
  listeningPulseRange: 0.5,
  levelFall: 6,
  idleLevel: 0.2,
  idleSwing: 0.07,
  idleRate: 1.3,
  /** After the revival the voice rests quieter (`pos < 10.5 ? 1 : .6`). */
  idleQuietFrom: 10.5,
  idleQuiet: 0.6,
  /** With "reduce motion" the voice is a still line at 35 % (`reduce ? .35 * voiceOn`). */
  reducedLevel: 0.35,
  /** The water flows with the voice: `clamp(.25 + level × 1.1)`. */
  flowBase: 0.25,
  flowGain: 1.1,
  /** The bars of the thread: their envelope and the swing of each one. */
  envelopeFloor: 0.28,
  envelopeWidth: 0.3,
  barRest: 0.55,
  barSwing: 0.45,
  barMin: 3,
  goldCurve: 1.4,
  barOpacity: 0.95,
  /**
   * The thread of the voice (motion spec §7): into the bar over `[0.08, 0.85]` of the way to the
   * voice page, then round the rosette over `[0.04, 0.72]` of the way to the listening page,
   * shrinking over `[0.55, 0.92]` (to 15 %) and fading over `[0.6, 0.92]` as the rosette lights.
   */
  /** It is not on the first page: it comes over the first 60 % of the way to the next story page. */
  threadFromFirstPage: 1 / 0.6,
  threadIntoBar: [0.08, 0.85] as const,
  threadIntoRing: [0.04, 0.72] as const,
  threadShrink: [0.55, 0.92] as const,
  threadShrinkTo: 0.15,
  threadFade: [0.6, 0.92] as const,
  /** The ring round the rosette: 1.38 radii, from 86 % as the rosette arrives; 18 pt bars. */
  ringRadius: 1.38,
  ringReach: 18,
  ringRise: 50,
  /** The bar under the mushaf page trails the page in (110 pt a page) and leaves at 60 pt a page. */
  followArriveTravel: 110,
  /**
   * The recited line advances with the finger over the five growing pages, through these words
   * (of Al-Fatiha's 29) on pages 0 to 5: each page rests on a word in the middle of a line, never
   * on two lines crossfading (motion spec §6).
   */
  lineStops: [0, 5.8, 11.5, 15, 22.2, 29] as const,
  /** A line comes up 8 points as it arrives (and none with "reduce motion"). */
  lineDrift: 8,
  /**
   * A word not read yet: in full ink, like a word read (D81; ui-complet chapter 2, change 2: « le
   * verset reste en pleine encre ; le mot lu est surligné d'or », no more grey on grey). It was
   * half as bright (owner's iPhone, 28 November 2026); the gold pill alone says where the voice is.
   */
  wordFloor: 1,
  /** The line leaves upwards after the revival, 40 points per page. */
  lineLeaveTravel: 40,
  /** The pill moves to the next word over the last 45 % of the current one. */
  pillMoveFrom: 0.55,
  /** The camera walks around the garden: degrees per page are in pages.ts (`turn`). */
  perspective: 1400,
  /** The garden over the settings (`GT`): it rises 26 points on the two voice pages. */
  featureLift: -26,
  featureScale: 0.94,
  friendsPreviewDrop: 30,
  friendsPreviewScale: 0.9,
  /** It shows again over the second half of the way to the goal (`f × 1.85 − .85`), at 60 %. */
  previewReturnShift: 0.85,
  /** Droplets rise from the thread into the garden while it grows (`growing`, up to 0.02 past). */
  growingEdge: 0.02,
  dropletCount: 20,
  dropletLifeS: 0.9,
  dropletLifeRangeS: 0.6,
  dropletArc: 30,
  dropletArcRange: 40,
  dropletSpread: 60,
  dropletGoldShare: 0.35,
  dropletOpacity: 0.85,
  /** Leaves fall while the garden dries (`dry`), more of them when the finger moves. */
  leafCount: 16,
  leafFrom: 5.45,
  leafTo: 8.9,
  leafSteadyFrom: 5.8,
  leafSteadyTo: 8.4,
  leafSteady: 0.18,
  leafLifeS: 1.8,
  leafLifeRangeS: 1.4,
  leafFall: 26,
  leafFallRange: 26,
  leafOpacity: 0.95,
  /** A leaf starts this far above the earth's top, in picture pixels, and up to 150 more. */
  leafStartAbove: 60,
  leafStartRange: 150,
  /** The revival: two rings of water leave the fountain, the green follows (`ring1`, `ring2`). */
  ringSecondDelay: 0.12,
  ringStart: 0.04,
  ringGrowth: 1.3,
  ringSecondGrowth: 1.15,
  ringOpacity: 0.95,
  ringSecondOpacity: 0.8,
  revivalReach: 1.85,
  revivalOvershoot: 1.1,
  /** The mushaf page (page 11) comes from below and leaves upwards, smaller. */
  pageEnterTravel: 70,
  pageEnterScale: 0.04,
  pageLeaveTravel: 30,
  pageLeaveScale: 0.1,
  followLeaveTravel: 60,
  /** The demonstration of the voice page: a word every 300 ms plus 26 ms per letter pair. */
  recitationStartMs: 500,
  wordBaseMs: 300,
  wordPerPairMs: 26,
  rereadHoldMs: 1500,
  rereadFixMs: 520,
  verseBreathMs: 260,
  recitationRestMs: 1900,
  wordFadeMs: 280,
  /** The word highlight glides from word to word in 180 ms, ease-out (MOTION-SPEC.md §4). */
  pillSlideMs: 180,
  /**
   * The night of the two voice pages is a curtain 1.5 screens high (the dusk, then a 0.5 screen
   * tail) that comes down over `[10, 11]` and leaves upwards over `[12, 13]` (motion spec §4).
   */
  curtainHeight: 1.5,
  /** The name at the top is light from 10.1 to 12.75 (the night reaches it first, leaves it last). */
  nameNightFrom: 10.1,
  nameNightTo: 12.75,
  nameColorMs: 400,
  /** The red word shakes 0, −3, 3, −2, 1, 0 points over 360 ms (motion spec §8). */
  shakeMs: 360,
  shakeOffsets: [0, -3, 3, -2, 1, 0] as const,
  /** The first page arrives on a 0.9 s spring (motion spec §2). */
  introResponseS: 0.9,
  /** The thirsty friend's words change in 250 ms once the heart has landed. */
  encouragedFadeMs: 250,
  /** Friends: each card arrives at its own speed, the heart flies over the second half of 12–13. */
  cardTravel: 60,
  cardTravelStep: 34,
  cardTilt: 3,
  /**
   * The heart flies over `[12.4, 12.88]` (motion spec §10): it lands at 88 % of the way, before the
   * settle's slow tail.
   */
  heartLead: 0.6,
  heartSpan: 0.48,
  heartPop: 0.35,
  heartTilt: 18,
  heartRest: 0.8,
  encouragedAt: 0.97,
  khatmaShare: 0.6,
  khatmaFloor: 0.55,
  khatmaRate: 1.4,
  /** The strong ease-out of the prototype (`--ease-out`), for the motions that run on a clock. */
  easeOutCurve: motion.curves.out,
  /** A choice under the finger: 97 % in 140 ms (`.opt:active`, skill `animate` › press feedback). */
  pressScale: 0.97,
  pressMs: 140,
  /** The settings: the rolling figures, the garden preview's crossfade. */
  rollMs: 260,
  /** The four bars beside "Récite" sway over 0.9 s (`.mini`). */
  equalizerMs: 900,
  /** Their phases (the CSS delays −.3, −.6, −.15 s of 0.9 s) and their reach (30 % to 100 %). */
  equalizerPhases: [0, 0.33, 0.66, 0.16] as const,
  equalizerFloor: 0.3,
  previewFadeMs: 450,
  /** The settings take touches once they are nearly in place (`.panel.on`, |d| < 0.3). */
  touchableWithin: 0.3,
  /** The last button is touchable when it is nearly opaque (`ctaO > .9`). */
  finishTouchableFrom: 0.9,
} as const;

/** The strong ease-out of the prototype (`--ease-out`), as the cubic it is: `1 − (1 − t)³`. */
export const EASE_OUT_POWER = 3;

/** The top of the earth block in picture pixels (`ISO`): its top, right and left corners. */
export const EARTH_TOP = {
  top: [584, 85],
  right: [1119, 415],
  left: [50, 415],
} as const;

/** The fountain, where the water comes back from, and the rings' ellipse, in picture pixels. */
export const FOUNTAIN = { cx: 584, cy: 415, rx: 534, ry: 333 } as const;

/**
 * The drop that waits over the dry garden of the short presentation's page 3 (D113, mockup
 * `.dropzone` and `.rings`): how high above the fountain, as a share of the garden's height (the
 * mockup's 70 points of fall in a garden of 322); its three rings on the earth, as shares of the
 * fountain's ellipse (58, 104 and 150 points wide where that ellipse is 358), fainter outwards;
 * how much it breathes and stretches as it falls.
 */
export const WAITING_DROP = {
  liftShare: 0.22,
  rings: [0.16, 0.29, 0.42],
  ringOpacity: 0.9,
  ringFade: 0.28,
  breathScale: 0.06,
  fallStretch: 0.3,
} as const;

/** The revival's green spreads as an ellipse centred on the fountain (`ellipse(45.6% 40.8% …)`). */
export const REVIVAL_ELLIPSE = {
  rxShare: 0.456,
  ryShare: 0.408,
  cxShare: 0.499,
  cyShare: 0.509,
} as const;

/**
 * The moments the « présentation v2 » adds (D81; its `css/v2.css`, played once when a page
 * arrives, none with Reduce Motion), in milliseconds.
 *
 * Page 3: as the finger brings it, the camera steps back (the complete garden shrinks to its place
 * in front, a transform of the garden under the finger, like its turn); once the scene has arrived,
 * the six gardens to come appear from the nearest to the farthest, each rising 14 points in
 * 0.7 s, 90 ms apart, after 0.2 s, on the strong ease-out (animate skill › Easing: what enters).
 * Page 8: the week's rows rise 8 points in 0.48 s, 80 ms apart. With Reduce Motion they fade in.
 */
export const INTRO_V2_MOTION = {
  islesDelayMs: 200,
  isleMs: 700,
  isleStaggerMs: 90,
  /** The scene is on the complete garden: within this much of its page of the story. */
  arrivedWithin: 0.02,
  /**
   * The short presentation (D113): once the garden has grown alone, the camera steps back in
   * 0.5 s (mockup `planche-moments-fr.jpg`), slow at both ends: something moving on screen
   * (animate skill › Easing: ease-in-out for what moves on screen).
   */
  stepBackMs: 500,
  stepBackCurve: motion.curves.inOut,
  /** With Reduce Motion: a crossfade, nothing rises. */
  reducedFadeMs: 300,
  rowMs: 480,
  rowStaggerMs: 80,
  rowRise: 8,
  curve: motion.curves.out,
} as const;

/**
 * The last page of the four (D113): with « Me le rappeler » off, the moments stay as faint as the
 * mockup draws them (`.chips.off { opacity: .38 }`), still buttons.
 */
export const SETUP_LOOK = {
  dimmedChoice: 0.38,
} as const;
