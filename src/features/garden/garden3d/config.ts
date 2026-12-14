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
  /**
   * Distance of the camera, and its clipping planes: anything on the plot fits between them, and
   * so does all the ground the camera sees, whatever the room the layout leaves the garden (D152:
   * at 120 m, the goal's sheet in large text left an island so small that the ground at the
   * bottom of the screen lay in front of the near plane, cut by it). The camera is orthographic:
   * its distance changes nothing in the picture (the aerial haze is measured from it).
   */
  camera: { distance: 240, near: 0.1, far: 400 },
  /**
   * D160, D161, the camera's hair: how much wider the frame is when it wears it
   * (`garden-three.ts` `setOrbit`). On the iOS check's simulator the lake stayed missing while the
   * projection its program got never changed value after its first drawing; one frame a hair wider
   * brought it back (D158, `settled-heal-camera`, 3 launches of 3), sending the same values again
   * did not. D161: worn from the 2nd frame drawn of each GL context and kept, turned over after the
   * first drawing of each other kind of ground: one change of value right after the ground's
   * first drawing, then the same value for good, as when the home's room is measured after the
   * first frame (22 launches of 22 with the lake). Worn for good, the frame is wider by this share
   * at every frame: an edge moves by 0.13 to 0.19 pixel on the home's frames (measured on a buffer
   * of 1206 × 2622, zoom 1 to 2.5), 0.4 at most elsewhere, about 0.2 pixel: never seen.
   */
  cameraHair: 1e-4,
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
  /**
   * Zoom: 1 is the frame at rest (for the home garden, the whole island: « l'île entière », point
   * 5), the smallest; a pinch can go closer, and a release below 1 springs back to it. Past a
   * limit, resistance up to `overshoot` times.
   */
  zoom: { min: 1, max: 2, overshoot: 1.12, doubleTap: 1.8 },
  /**
   * The close-ups keep the closeness they had before « l'île entière » (coordinator's decision of
   * 30 November 2026): the frame at rest used to span `home` widths of the view for the home garden
   * (v3) and `ownView` (the picture's box across the view) for a garden in its own view. The pinch
   * maximum, the double tap, the return glide and the look at the plant are multiplied by how much
   * smaller the island's frame is than that (`closeUpOf`), so a close-up looks as before while the
   * rest stays the whole island.
   *
   * Since the award redesign (D90) `home` is also how the home garden rests: its picture's box
   * spans 1.46 widths of the view (`stageFrameFor`, `framing: 'close'`), so its close-ups are
   * those of v3 again (`closeUpOf` gives 1) and contemplating it shows the whole island.
   */
  closeUp: { home: 1.46, ownView: 1 },
  /**
   * How big the home garden rests since « le jardin sur l'eau » (maquette « accueil v2 »
   * validated on 6 December 2026, D142): its picture's box spans this many widths of the view
   * (1.46 before, the award redesign's D90), so the island fills the screen and the lake shows
   * around it as the mockup draws it. Kept apart from `closeUp.home`, which is what a close-up
   * is measured against (v3's own closeness): the home garden still rests at `closeUpOf` 1, and
   * the close-ups of a garden framed as the whole island are the ones they were.
   */
  homeRest: { widthShare: 1.85 },
  /**
   * The first day told by the home (D150), framed as the validated mockup frames it: the box of
   * the pictures 585 points wide on a screen of 402 (`proto/scene.js`, `ISLAND.w`), the island's
   * tips past the screen's edges. The home itself keeps its own framing (`homeFramingFor`).
   */
  storyRest: { widthShare: 585 / 402 },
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
   * « L'île entière » (rapport ui-complet, chapitre 4, « La règle de caméra, exacte », approved by
   * the owner on 30 November 2026): at rest the whole island keeps `margin` points from every edge
   * of its free zone. The island is the box of everything the garden draws, at every stage (the
   * test `island-framing.test.ts` reads the shipped model): the slab's square (`half`, in metres
   * from the axis), from the slab's foot (`bottom`) to the top of the tallest tree (`top`). The
   * soft shade baked at the foot of a tree near the rim reaches up to `groundMarkReach` past it, a
   * nearly clear decal, left out of the box so that the tips sit at the margin (point 4).
   * `turnSamples`: the angles the extent over a whole turn is taken at (point 5).
   */
  /**
   * The gold plan on the bare earth of day one (rapport 4.5, `earth-plan.ts`): its line and its soft
   * glow, flat strips in metres (about 1.6 and 5 points at the home's frame), a few centimetres
   * over the ground so that the earth never shows through.
   */
  /**
   * Since « L'eau d'abord » (D111): the line finer and whole (it was pale by day), its glow a
   * little wider; a trace fades in `fadeMs` when its element is there; at the first water a wave
   * of light crosses the plan from the basin in `waveMs`, a band `waveWidth` metres wide that
   * whitens the line where it passes (gold on gold did not show), out to `waveReach` metres.
   */
  /**
   * D119, the halo of the validated mockups (premier-jour, sol-et-arbre « jour 1 »): a wide, soft
   * light on the earth on both sides of the line, computed in the plan's shader from the distance
   * to each loop (`planHaloAt`): a bell of width `sigma` metres, gone at `reach` (it fades out
   * from `fadeFrom`), its light added to the earth's, `opacity` strong; by night wider, stronger
   * and paler (`pale`: towards the light of the line), as the night mockup draws it. The line's
   * heart whitens by `core` (the mockup's line is whiter at night). `reach` keeps the halo
   * off the channels' water and the first tree's foot (earth-plan.test.ts, garden-three.test.ts).
   */
  earthPlan: {
    line: 0.12,
    halo: {
      sigma: { day: 0.15, night: 0.19 },
      fadeFrom: 0.3,
      reach: 0.55,
      opacity: { day: 0.42, night: 0.7 },
      pale: { day: 0, night: 0.1 },
    },
    core: { day: 0.05, night: 0.55 },
    lineOpacity: 1,
    height: 0.03,
    fadeMs: 400,
    waveMs: 1300,
    waveDelayMs: 200,
    waveWidth: 2.4,
    waveReach: 14,
    waveGlow: 0.9,
  },
  /**
   * The bare earth in the shader (look-three.ts, D111). `grain`: per metre, the fine specks
   * (4 cm) and the soft clods (12 cm), and how much each moves the earth's colour (sober: a few
   * percent either way); only for an earth that has no real soil yet (D116: a real soil has its
   * grain in its texture, and two grains are never laid one over the other). `wet`: the earth the
   * water wets is multiplied by `tone`, over `margin` metres around the water (the paving then
   * covers it); half as much when the water is low.
   *
   * `furrows` (D116): the furrows of a real soil are fine parallel lines, which shimmer when a
   * garden turns or tilts once they are only a few pixels wide. They are drawn whole while a
   * furrow spans `softFrom` pixels or more (the whole island on the narrowest phone: about six),
   * and fade to the even tone of the raked earth, colour and light together, as they get finer:
   * flat at `flatAt` pixels, before the two pixels a screen needs to draw a line and its gap.
   */
  earth: {
    grain: { fine: 25, fineAmount: 0.09, coarse: 8.5, coarseAmount: 0.2 },
    wet: { margin: 1.1, tone: [0.72, 0.67, 0.62] as const, low: 0.5 },
    furrows: { softFrom: 5, flatAt: 2.5 },
  },
  /**
   * The place the island rests in (maquette « accueil v2 », D142): a plane around it, water or
   * earth, that meets the sky at the horizon. The mockup's own numbers
   * (`gen/accueil-v2/tools/jobs.py`); its colours are in `src/ui/sky-tokens.ts` (`lakeColors`).
   *
   * - `size`: the plane's side in metres — wide enough that its own edge is never seen, at any
   *   room the layout leaves the garden on any iPhone (D152, `ground-footprint.test.ts`: 260 m
   *   showed its edge under the goal's sheet in large text);
   * - `waterY`, `earthY`: where the plane lies, in metres, under the island's rim (`island.bottom`
   *   is −0.71): the water a little below it, so the island stands out of the lake; the earth just
   *   under it, so the island rests on the ground;
   * - `fade`: in metres from the garden's centre, away from the viewer, where the plane starts to
   *   melt into the sky and where it is gone: the horizon, just behind the island;
   * - `span`: over these metres, from the viewer to the far side, the water goes from its near
   *   colour to its far one;
   * - `earthNearReach`: how far the earth's near colour reaches, in metres, past the island's rim;
   * - `reflection.texture`: the side of the square the garden's reflection is drawn into, in
   *   pixels. It is a second drawing of the garden: it is made again only when the camera, the
   *   sky or the garden itself has moved (`LakeView.invalidate`), not at every frame;
   * - `ripple.speed`: how fast the lying ripples travel, in radians a second.
   */
  lake: {
    size: 600,
    waterY: -0.35,
    earthY: -0.04,
    fade: { water: { from: 16.6, to: 18.4 }, earth: { from: 16, to: 18.2 } },
    span: { from: -18, to: 15 },
    earthNearReach: 9,
    reflection: { texture: 512 },
    ripple: { speed: 0.35 },
    /**
     * The plain that becomes the lake on the first day (D150): the water spreads from the island's
     * edge (`from`, metres from the centre) past the horizon (`to`), its rim this soft (`edge`).
     */
    spread: { from: 9, to: 30, edge: 2.5 },
    /**
     * The earth's own glow, a share of its colour, far and near the viewer (D150): lit by the sun
     * and the sky it came out about 10 % darker than its look, more so near us (#D7C29F against
     * #C2AC8C, measured on the web render), which the still picture's drawn ground shows as it is
     * (D149). With it, the earth of the 3D garden and of the still picture differ by less than 8
     * levels.
     */
    earthGlow: { far: 0.12, near: 0.18 },
  },
  /**
   * Where the entrance of the day's first opening lands on this garden (D149,
   * `publishLaunchLanding`): the canals run from the basin to `canalReach` of the island's half
   * side, along its two axes (the chahar bagh's cross); the drop falls `basinLift` metres above
   * the plot's centre (the water of the basin); the horizon is where the lake melts into the sky
   * (`lake.fade.water`, its middle).
   */
  launchLanding: { canalReach: 0.86, basinLift: 0.6 },
  island: {
    half: 9.04,
    bottom: -0.71,
    top: 4.1,
    groundMarkReach: 0.6,
    margin: 16,
    turnSamples: 72,
    /** The pictures were cut this many pixels around the island (`picture.cropBox`). */
    pictureInset: 16,
  },
  /**
   * The stage of the home garden before its room is measured: the picture's box across this share
   * of the view's width, its centre at this share of its height. Once the view has a size the
   * frame is worked out from the island (`stageFrameFor`); this is only the first guess, chosen so
   * that the island already fits the width of a common phone.
   */
  stage: {
    widthShare: 0.95,
    centerYShare: 0.444,
  },
  /**
   * The home garden rests as the whole island, then close (`homeFramingFor`, D111). The change
   * happens while its screen is away (back from the reader, the garden is found in its new frame:
   * nothing moves for nobody); should it happen in front of the person (a journal that arrives
   * from another phone), the frame glides there in `changeMs` on the strong ease-in-out (animate
   * skill: moving on screen), at once with Reduce Motion.
   */
  framing: { changeMs: 800 },
  /**
   * The return glide (maquette-wow, `growOnReturn`, owner's decision of 27 November 2026): the
   * camera goes to the plant that grew (zoom, the plant at the middle of the screen), the plant
   * grows one step, then the camera comes back. Times in milliseconds; the curves are the animate
   * skill's strong ease-in-out (moving on screen) and strong ease-out (arriving).
   */
  glide: {
    zoom: 1.9,
    /**
     * The first hizb's water (D117): its element is the whole cross, from the basin to the four
     * ends, and its moments cross the whole plan (the wave of light, the water running along the
     * arms). The camera goes to the basin this close only, times the island at rest, so that the
     * four arms and the four beds stay in view: the validated mockup's camera
     * (`sequence-premiere-page-fr.jpg`, images 2 to 5). The plant's close-up above (2.9 times the
     * whole island) left the arms and the plan off the screen.
     */
    waterZoom: 1.45,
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
   * `js/v3.js`, `contemplate`): the frame moves to the island's frame of the contemplated screen
   * (« l'île entière », point 6: the free zone is then the screen under its safe area, over the
   * signature) in 1100 ms; the garden turns one turn in about three minutes (`az += 0.00055` a
   * frame at 60 fps, in radians a second here); leaving, the frame comes back in 800 ms, the
   * camera in 700.
   */
  contemplate: {
    toMs: 1100,
    backMs: 800,
    orbitBackMs: 700,
    turnPerSecond: 0.00055 * 60,
  },
  /**
   * The flat ground kept under the home garden (D159) looks at its camera this often, in
   * milliseconds, while the garden is on screen: a net for the moves no event announces (the
   * double tap's zoom), read from the controller, never in the render loop.
   */
  groundFollow: { pollMs: 200 },
  /**
   * CHECK BUILD ONLY: the line the screen check writes on the ground of the home garden at its
   * photograph (D153, made passive by D155: `ground-check.ts`). Messages are cut at `textMax`
   * characters, `listMax` of each kind at most. `watchedFrames`: the first frames of each GL
   * context after whose every step the GL's errors are read (D155, `ground-experiment.ts`).
   * `beforeD152`: the camera's distance and the ground plane's side before D152 moved them (240 m
   * and 600 m since), for the experiment's `old-camera` frames. `recordedFrames`: the first
   * frames of each GL context whose time and reflection the check notes (D157, `frames …`).
   */
  groundCheck: {
    textMax: 160,
    listMax: 4,
    watchedFrames: 3,
    recordedFrames: 60,
    beforeD152: { cameraDistance: 120, groundSize: 260 },
    /**
     * D158, the variants `settled-…`: the first frame of a context waits until the home's frame
     * has not moved for this long (the room measured, as when the lake was missing).
     */
    settledMs: 5000,
    /**
     * D158: the frame of a context at which a `settled-heal-…` variant tries its one cure: two
     * frames without it first, and early enough to fall inside the film of 120 s (D157's 4th frames
     * came 60 to 99 s after the first).
     */
    healFrame: 3,
    /**
     * D158, `settled-heal-camera`: how much wider the frustum is for that one frame (a hair). The
     * app's own hair (`cameraHair`, D160) is this value.
     */
    healNudge: 1e-4,
    /**
     * D161, `settled-hair-once-2` and `settled-hair-once-3`: the one frame of a context drawn a hair
     * wider (`healNudge`), the app's own hair cut; the frame after it is as it was.
     */
    hairOnceEarly: 2,
    hairOnceLate: 3,
    /**
     * D161, `settled-hair-window`: a hair one frame in two, on the even frames from the 2nd to this
     * one; the frame's value changes at every frame until the one after it.
     */
    hairWindowFrames: 40,
    /** D161: the changes of the frame's value journaled one by one in a context; then a count. */
    frameChangesListed: 10,
    /** D158: the most changes listed for a value of the frames line; then `+<the rest>`. */
    changesMax: 8,
    /** D158: the most events kept in the journal (the same told again counts once). */
    eventsMax: 44,
    /** D158: the longest line the check copies (`ios-check.yml`, `cut -c1-1500`). */
    lineMax: 1500,
  },
} as const;

/**
 * The passage to a friend's garden (maquette-wow toFriend, validated on 27 November 2026): the
 * garden turns a quarter in 2000 ms (ease-in-out) while a wave of light leaves the basin. The
 * same value is written in docs/design/maquette-wow/MOTION.md.
 */
export const HOME_PASSAGE = { turnMs: 2000 } as const;
