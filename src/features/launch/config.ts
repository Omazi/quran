/**
 * The timings and proportions of the entrance « On descend dans le jardin » (docs/DECISIONS.md,
 * D149), read from the validated mockup (gen/entree-v3/jardin/proto/scene.js, `launchState`, form
 * `full`). Milliseconds from the first frame of the app (the native launch screen's flat mist);
 * lengths as shares of the mockup's screen (402 × 874 points), so that a narrower or shorter phone
 * keeps the same picture. Colours are in `src/ui/tokens.ts` (`entranceLook`).
 */
export const ENTRANCE = {
  /** The mockup's screen, in points: every length below is a share of it. */
  design: { width: 402, height: 874 },
  /** The relief of the cloud appears on the flat mist of the launch screen (`tex`). */
  relief: { from: 0, to: 220 },
  /** The clouds open from inside, thin places first: their threshold sweeps, ease-in-out (`p`). */
  open: { from: 340, to: 1200, threshold: [-0.14, 1.04] as const },
  /** They spread towards the edges as they are crossed: a zoom that speeds up (`zoom`). */
  zoom: { from: 260, to: 1260, by: 1.5, centre: { x: 201 / 402, y: 430 / 874 } },
  /** What is left of them goes (`cover`). */
  cover: { from: 1200, to: 1300 },
  /**
   * The descent (`k`): the island grows from `startScale` of its size at rest to its size at rest,
   * its centre comes up by `lift` of the screen's height, and the horizon goes down from `horizon`
   * of the screen's height to its place at rest (ease-out, the fifth power for the horizon).
   */
  descent: { from: 300, to: 1260, startScale: 0.26, lift: 16 / 874, horizon: 46 / 874 },
  /**
   * Where the garden rests on the mockup's screen, for a descent that no screen told where to land
   * (`publishLaunchLanding`): the island's centre and the horizon, as shares of the height.
   */
  rest: { centreY: 454 / 874, horizon: 232 / 874 },
  /** The name, written right to left in gold, then crossed (`nameIn`, `nameOut`, `sheen`). */
  name: {
    writeFrom: 70,
    writeTo: 380,
    /** Its opacity reaches 1 within this share of the writing. */
    showWithin: 0.25,
    leaveFrom: 430,
    leaveTo: 660,
    /** It grows this much as it fades: the camera passes through it. */
    grow: 0.1,
    sheenFrom: 160,
    sheenTo: 620,
    /** The light on the gold travels from before the word to past it (gradient offsets). */
    sheenPath: [-0.2, 1.2] as const,
    /** Its box: a square this share of the screen's width, centred at this share of its height. */
    size: 176 / 402,
    centreY: 372 / 874,
  },
  /** The jim's dot becomes the drop, falls, and the camera follows it to the fountain. */
  drop: {
    from: 430,
    to: 1170,
    /** Its radius, as a share of the screen's width, from the dot to the fall's end. */
    radius: [5.6 / 402, 4.6 / 402] as const,
    /** The streak of light above it, as a share of the screen's width, at its longest. */
    trail: 40 / 402,
    /** Where the streak shows: in from 0 to `trailIn` of the fall, out from `trailOut`. */
    trailIn: 0.3,
    trailOut: 0.85,
    /** It disappears into the basin over the last share of the fall. */
    vanishFrom: 0.96,
    /** Nothing of it is drawn from here: the splash has taken its place. */
    goneAt: 1190,
  },
  /** The drop touches the basin: a flash and two rings (`v`). */
  splash: {
    from: 1150,
    to: 1650,
    /** The second ring starts this share later. */
    ringDelays: [0, 0.22] as const,
    /** The rings' radius, as a share of the screen's width: from, and how far they go. */
    ringFrom: 8 / 402,
    ringReach: 120 / 402,
    /** The flat ellipse of the water seen from above: its height over its width. */
    flatten: 0.6,
    flashSize: 36 / 402,
    /** The flash grows from this to this. */
    flashGrowth: [0.6, 1.4] as const,
  },
  /** The light runs in the four canals, then fades. */
  canal: { from: 1170, to: 1700, fadeFrom: 1500, fadeTo: 1800 },
  /** The home's own words come in a fade; the home can be used. */
  words: { from: 1220, to: 1500 },
  /** Nothing of the entrance is left; the home answers every touch. */
  endAt: 1500,
  /**
   * The name waits here, written, if the garden at rest is not there yet: nothing falls onto a
   * screen that is not laid out.
   */
  holdAt: 430,
  /** A touch: everything left goes in this time (motion.md › Let people cancel motion). */
  touchMs: 250,
  /** Reduce Motion: no descent, the mist leaves in a fade of this length over the home in place. */
  reducedFadeMs: 300,
} as const;

/**
 * How long the entrance waits, once the app is ready, for the screen it lands on to say where its
 * garden rests (`publishLaunchLanding`); past it, it descends onto the sky alone. The name is on
 * the screen meanwhile.
 */
export const LANDING_WAIT_MS = 800;

/**
 * How late the overlay may be taken away after its last frame should have been drawn, when the
 * frames themselves did not say so (a frame callback that stopped: D71). Never sooner.
 */
export const END_SLACK_MS = 500;

/** A late frame does not skip a part of the entrance (as the first drop's clock). */
export const LONGEST_FRAME_MS = 50;

/**
 * The longest the entrance waits to know whether it is the day's first opening; past it, the
 * descent plays. The native launch screen's flat mist stays meanwhile: nothing jumps.
 */
export const FORM_WAIT_MS = 300;
