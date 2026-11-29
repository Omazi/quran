/**
 * Settings of the garden in 3D (decision D40). The camera and the light are those the garden
 * pictures were rendered with (`/home/claude/gen/garden3d/tool/render_app.py` and `garden.js`),
 * so that the 3D garden, at rest, is the picture; the rest are the limits of what a person can
 * do with it. No rule of the garden lives here.
 */

const DEG = Math.PI / 180;

/** The camera of the pictures: an orthographic view of 20.2 m of height for 900 pixels. */
const PICTURE = {
  azimuth: 45 * DEG,
  elevation: 38 * DEG,
  /** Where the camera looks, in metres: the garden's axis, 1.5 m above the ground. */
  target: [0, 1.5, 0] as const,
  viewHeight: 20.2,
  renderPixels: { width: 1200, height: 900 },
  /** The box every picture was cut to (tools/garden-pictures, union of the set plus 16 px). */
  cropBox: { left: 15, top: 79, right: 1185, bottom: 895 },
} as const;

const UNIT = PICTURE.viewHeight / PICTURE.renderPixels.height;

export const GARDEN_3D = {
  picture: PICTURE,
  /** The box of the pictures in metres, relative to the point the camera looks at. */
  frame: {
    width: (PICTURE.cropBox.right - PICTURE.cropBox.left) * UNIT,
    height: (PICTURE.cropBox.bottom - PICTURE.cropBox.top) * UNIT,
    centerX:
      ((PICTURE.cropBox.left + PICTURE.cropBox.right) / 2 - PICTURE.renderPixels.width / 2) * UNIT,
    centerY:
      (PICTURE.renderPixels.height / 2 - (PICTURE.cropBox.top + PICTURE.cropBox.bottom) / 2) * UNIT,
  },
  /**
   * Where the home callout is pinned when no plant grows (home design B): the foot of the fountain,
   * at the garden's centre, on the ground, as a plant's anchor is its foot (`growth-three.ts`).
   */
  centreAnchor: [0, 0, 0] as const,
  /**
   * The callout is told again when an anchor moved by at least this much (points): less does not
   * show, and the screen is not laid out again for nothing.
   */
  anchorStep: 0.25,
  /** Distance of the camera, and its clipping planes: anything on the plot fits between them. */
  camera: { distance: 120, near: 0.1, far: 400 },
  /**
   * Half the plot's diagonal, in metres (an 18 m square): the rim the finger moves 1:1
   * (gestures skill, "1:1 means 1:1").
   */
  rimRadius: 9 * Math.SQRT2,
  /**
   * How far the camera tilts (radians). Below, the garden flattens to a line; above, it becomes a
   * map. `overshoot`: how far a drag goes past a limit, with resistance, before it springs back
   * (gestures skill, "Rubber-band at the edges").
   */
  elevation: { min: 22 * DEG, max: 58 * DEG, overshoot: 6 * DEG },
  /**
   * What the camera must keep in view when it tilts: the plot's diagonal and the height of the
   * tallest trees, in metres. A higher camera sees the plot deeper, so the frame widens.
   */
  fit: { depth: 18 * Math.SQRT2, height: 5 },
  /** Zoom: 1 is the picture; never smaller. Past a limit, resistance up to `overshoot` times. */
  zoom: { min: 1, max: 2, overshoot: 1.12, doubleTap: 1.8 },
  /**
   * How much of the room a zoomed view has to move in, once zoomed: the garden's centre never
   * gets close to the edge of the view, which would leave the view on the cut.
   */
  panReach: 0.6,
  /**
   * How far past that room the frame still follows two fingers, with resistance, before it springs
   * back on release (a share of the picture frame's half size): never a wall under the fingers.
   */
  panOvershoot: 0.12,
  /**
   * The edges of the view dissolve into the page (the GL view is transparent, so what is under it,
   * the page's own gradient, shows through): from `fromZoom` the fade grows to `width` (a share of
   * the view's smaller side) at `fullAtZoom`. At rest nothing fades: the garden is the picture.
   */
  edgeFade: { width: 0.16, fromZoom: 1.05, fullAtZoom: 1.5 },
  /**
   * The spin after the finger lets go: the deceleration of a scroll view (0.998 per millisecond,
   * UIScrollView's normal rate), and the speed below which it stops (radians per millisecond).
   */
  spin: { deceleration: 0.998, restVelocity: 0.00005 },
  /**
   * Going back to the default view, or into the limits after a release: an exponential approach,
   * which any touch interrupts. Time constant in milliseconds, and the distance that counts as
   * arrived.
   */
  settle: { timeConstantMs: 90, epsilon: 0.0005 },
  /** One VoiceOver action turns the garden by a quarter. */
  accessibilityTurn: Math.PI / 2,
  /** Movement before a drag starts, in points, so that the page can still scroll vertically. */
  dragActivation: 10,
  /**
   * The light of the pictures (garden.js): a broad sky light and a gentle sun from the left of
   * the picture, with soft shadows. The shadow map is smaller than the pictures' (4096), and drawn
   * again only when the stage changes: the sun does not move.
   */
  light: {
    sky: { color: 0xffffff, ground: 0xcfc3b0, intensity: 1.9 },
    sun: { color: 0xfff3df, intensity: 1.75, position: [-14, 30, 22] as const },
    shadow: {
      mapSize: 2048,
      bounds: { left: -18, right: 18, top: 20, bottom: -18, near: 1, far: 100 },
      bias: -0.0004,
      normalBias: 0.035,
      radius: 6,
      intensity: 0.55,
    },
  },
  /**
   * The picture tool's wilt per foliage stage (render_app.py FOLIAGE): how far living plants have
   * turned from green to straw.
   */
  wiltByFoliage: [0, 0.5, 0.8, 1] as const,
  /**
   * The GL view draws at this many pixels per point at most (D52): on a 3x screen, 2.25 times
   * fewer pixels to fill and to keep in memory, for a picture scaled up by 1.5.
   */
  maxPixelRatio: 2,
  /** How long the 3D garden takes to replace the picture once its first frame is drawn. */
  revealMs: 200,
  /**
   * The home garden, full screen under the sky (maquette-wow, `app.js` VIEWS.home; v3, approved on
   * 28 November 2026: « un jardin plus grand »): the picture's box is 1.46 times as wide as the
   * screen (1.32 before), its centre at 44.4 % of the screen's height. The garden
   * runs past both edges of the screen, as in the validated shots 01 to 04. Those are the values
   * of the mockup's phone; on another screen the frame is measured (`stageFrameFor`).
   */
  stage: {
    widthShare: 1.46,
    centerYShare: 0.444,
    /**
     * A new garden is framed closer, around the fountain where the first hizb build (the channels,
     * the paving), then the view widens hizb after hizb to the frame above (owner's brief on the
     * home's clarity, 29 November 2026: a large plot of earth with a tiny building site). `zoom` at
     * no hizb finished, back to 1 at `untilHizb`.
     */
    early: { zoom: 1.4, untilHizb: 10 },
    /**
     * Per screen (`stageFrameFor`): the slab's front corner rests this many points above the
     * glass panel, as in shot 01; the garden is never narrower than the screen.
     */
    gapAbovePanel: 4,
    minWidthShare: 1,
    /** The 16 px the pictures were cut with around the garden, as a share of the box's height. */
    margin: 16 / (PICTURE.cropBox.bottom - PICTURE.cropBox.top),
  },
  /**
   * The return glide (maquette-wow, `growOnReturn`, owner's decision of 27 November 2026): the
   * camera goes to the plant that grew (zoom, the plant at the middle of the screen), the plant
   * grows one step, then the camera comes back. Times in milliseconds; the curves are the animate
   * skill's strong ease-in-out (moving on screen) and strong ease-out (arriving).
   */
  glide: {
    zoom: 1.9,
    focusY: 0.5,
    toMs: 800,
    /** The growth during the glide: its own duration, but never longer than this. */
    growMaxMs: 1100,
    holdMs: 150,
    backMs: 600,
    /** After a tap, the camera comes back this fast and the plant takes its size at once. */
    interruptedBackMs: 450,
    /** A tap on "Un grenadier pousse": the camera goes to the plant, a second tap comes back. */
    look: { zoom: 2.1, toMs: 900, backMs: 700 },
    easeInOut: { x1: 0.77, y1: 0, x2: 0.175, y2: 1 },
    easeOut: { x1: 0.23, y1: 1, x2: 0.32, y2: 1 },
  },
  /**
   * Contemplating the home garden (award review v3, approved on 28 November 2026; maquette
   * `js/v3.js`, `contemplate`): the frame grows to 1.58 screens wide, its centre at 45.5 % of the
   * height, in 1100 ms; the garden turns one turn in about three minutes (`az += 0.00055` a frame
   * at 60 fps, in radians a second here); leaving, the frame comes back in 800 ms, the camera in 700.
   */
  contemplate: {
    frame: { kind: 'stage', widthShare: 1.58, centerYShare: 0.455 } as const,
    toMs: 1100,
    backMs: 800,
    orbitBackMs: 700,
    turnPerSecond: 0.00055 * 60,
  },
} as const;

/**
 * The passage to a friend's garden (maquette-wow toFriend, validated on 27 November 2026): the
 * garden turns a quarter in 2000 ms (ease-in-out) while a wave of light leaves the basin. The
 * same value is written in docs/design/maquette-wow/MOTION.md.
 */
export const HOME_PASSAGE = { turnMs: 2000 } as const;
