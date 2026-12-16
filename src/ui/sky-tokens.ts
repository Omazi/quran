/**
 * The sky behind the home garden, hour by hour, as the validated mockup draws it
 * (docs/design/maquette-wow, `js/sky.js`, owner's validation of 27 November 2026). Each keyframe
 * gives the three colours of the sky's gradient, how many stars show, how much night it is, and
 * the light the garden receives from the sun or the moon. Between two keyframes everything is
 * interpolated (`skyStateAt` in src/features/garden/sky).
 *
 * The values are the mockup's own. At 12:30 the light is exactly the light the garden pictures
 * were rendered with (`GARDEN_3D.light`), so that the garden at noon is the picture.
 *
 * The blues of the day (8:00, 12:30, 16:00) are those of the maquette « accueil v2 » of
 * 6 December 2026 (D143): it says its own day sky is « celui de 10 h de l'appli », and paints it
 * from #6BA4D5 at the top of the screen to #A9CBE7 lower down. The three day keyframes are moved
 * by the one step that brings 10:00 exactly onto those two colours, so the hours keep their order
 * and their distances: the morning stays the palest, noon the deepest. Before D143 the sky at
 * 10:00 was #76ADD9 over #C3DCEC and the white sun hardly showed on it.
 */

export interface SkyKeyframe {
  /** Hour of the day, 0 to 24. */
  readonly hour: number;
  /** The gradient: top of the screen, its middle (46 %), its lower part (82 %). */
  readonly top: string;
  readonly mid: string;
  readonly low: string;
  /** How visible the stars are, 0 to 1. */
  readonly stars: number;
  /** How much night it is, 0 (day) to 1 (night): fireflies, the moon, the water's glow. */
  readonly night: number;
  /** The directional light (the sun by day, the moon at night). */
  readonly sunColor: string;
  readonly sunIntensity: number;
  /** The sky light: its colour from above, from the ground, and its strength. */
  readonly hemiSky: string;
  readonly hemiGround: string;
  readonly hemiIntensity: number;
  /** How dark the shadows are, 0 to 1. */
  readonly shadow: number;
}

const NIGHT: Omit<SkyKeyframe, 'hour' | 'top' | 'mid' | 'low' | 'stars'> = {
  night: 1,
  sunColor: '#B4C6F4',
  sunIntensity: 0.75,
  hemiSky: '#7484B8',
  hemiGround: '#34344A',
  hemiIntensity: 1.25,
  shadow: 0.35,
};

/** The day, keyframe by keyframe; the last repeats the first at 24:00. */
export const skyKeyframes: readonly SkyKeyframe[] = [
  { hour: 0, top: '#0A0F24', mid: '#151B3B', low: '#2A2B4C', stars: 1, ...NIGHT },
  {
    hour: 4.8,
    top: '#0D1330',
    mid: '#1E2347',
    low: '#3A3457',
    stars: 0.9,
    ...NIGHT,
    sunIntensity: 0.7,
    hemiIntensity: 1.2,
    shadow: 0.3,
  },
  {
    hour: 5.7,
    top: '#1D2954',
    mid: '#5A4A73',
    low: '#D58E7C',
    stars: 0.45,
    night: 0.75,
    sunColor: '#FFB8A0',
    sunIntensity: 0.8,
    hemiSky: '#A898C0',
    hemiGround: '#4A3A40',
    hemiIntensity: 1.3,
    shadow: 0.35,
  },
  {
    hour: 6.5,
    top: '#8296C8',
    mid: '#E8C6CC',
    low: '#FFE0C4',
    stars: 0.02,
    night: 0.15,
    sunColor: '#FFD2B4',
    sunIntensity: 1.4,
    hemiSky: '#F4E4F0',
    hemiGround: '#A89080',
    hemiIntensity: 1.7,
    shadow: 0.45,
  },
  {
    hour: 8,
    top: '#72A7D4',
    mid: '#B2CEE5',
    low: '#FBE6CF',
    stars: 0,
    night: 0,
    sunColor: '#FFF0DA',
    sunIntensity: 1.6,
    hemiSky: '#FFFFFF',
    hemiGround: '#CFC3B0',
    hemiIntensity: 1.85,
    shadow: 0.55,
  },
  {
    hour: 12.5,
    top: '#61A1D7',
    mid: '#9CC6E9',
    low: '#F3EEE4',
    stars: 0,
    night: 0,
    sunColor: '#FFF3DF',
    sunIntensity: 1.75,
    hemiSky: '#FFFFFF',
    hemiGround: '#CFC3B0',
    hemiIntensity: 1.9,
    shadow: 0.55,
  },
  {
    hour: 16,
    top: '#6BA3D4',
    mid: '#AECBE5',
    low: '#FBE3C6',
    stars: 0,
    night: 0,
    sunColor: '#FFEBD0',
    sunIntensity: 1.7,
    hemiSky: '#FFF8F0',
    hemiGround: '#CFC0A8',
    hemiIntensity: 1.85,
    shadow: 0.55,
  },
  {
    hour: 17.6,
    top: '#6B82B8',
    mid: '#E6B790',
    low: '#FFDAA2',
    stars: 0,
    night: 0.05,
    sunColor: '#FFD4A2',
    sunIntensity: 1.9,
    hemiSky: '#FFF4E8',
    hemiGround: '#B8A890',
    hemiIntensity: 1.75,
    shadow: 0.55,
  },
  {
    hour: 18.4,
    top: '#3C4782',
    mid: '#C7777B',
    low: '#F6A36D',
    stars: 0.1,
    night: 0.3,
    sunColor: '#FFC896',
    sunIntensity: 1.75,
    hemiSky: '#F4ECE8',
    hemiGround: '#909088',
    hemiIntensity: 1.65,
    shadow: 0.5,
  },
  {
    hour: 19.2,
    top: '#1C2350',
    mid: '#4F3B66',
    low: '#9A5A63',
    stars: 0.5,
    night: 0.7,
    sunColor: '#D8B0D0',
    sunIntensity: 1,
    hemiSky: '#B0A0C8',
    hemiGround: '#504050',
    hemiIntensity: 1.3,
    shadow: 0.35,
  },
  { hour: 20.2, top: '#0E1433', mid: '#211F42', low: '#3E2F4D', stars: 0.9, ...NIGHT },
  { hour: 24, top: '#0A0F24', mid: '#151B3B', low: '#2A2B4C', stars: 1, ...NIGHT },
];

/**
 * The radial light of the sun and of the moon (the mockup's `.sky-sun` and `.sky-moon`
 * gradients): `at` is the distance from the centre as a share of the half-diagonal of the light's
 * square, `alpha` the opacity there. The moon's crescent is a disc of the sky's colour laid over
 * its face, `shadow` (points: offset from the centre, radius) at `opacity`.
 */
export const skyLightShapes = {
  /**
   * The sun, as the validated mockup of « le jardin sur l'eau » draws it (D142,
   * `gen/accueil-v2/proto/accueil.css`, `.sun`): a white disc of 34 points across, warm at its
   * edge and gone by 25 points, with the tight glow of its shadow around it. Before D142 its
   * light spread to 158 points and the sun read as a blur and not as an astre (critique of
   * 6 December 2026, point 2). The stop at index 2 is the sun's own body, which the profile may
   * draw over its veil (`sunDiscRadius`); the room kept clear of the words is the larger of it
   * and the moon's face (`HOME_SKY_BODY.radius`).
   */
  sun: [
    { at: 0, color: 'core', alpha: 1 },
    { at: 0.034, color: 'core', alpha: 1 },
    { at: 0.043, color: 'tint', alpha: 0.95 },
    { at: 0.05, color: 'tint', alpha: 0.45 },
    { at: 0.12, color: 'tint', alpha: 0.14 },
    { at: 0.22, color: 'tint', alpha: 0 },
  ],
  moon: [
    { at: 0, color: 'face', alpha: 1 },
    { at: 0.13, color: 'face', alpha: 1 },
    { at: 0.15, color: 'halo', alpha: 0.35 },
    { at: 0.32, color: 'halo', alpha: 0.1 },
    { at: 0.6, color: 'halo', alpha: 0 },
  ],
  /**
   * The sun's own body, the astre (D142): a disc of `skyLights.sunCore` as wide as the bright part
   * of its light (`sun`, the stop at 0.085, which is also the radius the home and the profile keep
   * their words clear of), full to `at` 0.55 of that radius and gone at its edge. It is what makes
   * the sun an astre and not a blur, and it is the only piece of the sky's light that may be drawn
   * OVER the veil of a dark appearance (`SkyLights` › `layer`): it never reaches the words.
   */
  sunDisc: [
    { at: 0, alpha: 1 },
    { at: 0.55, alpha: 1 },
    { at: 1, alpha: 0 },
  ],
  /**
   * How the moon's crescent is drawn (D142): the shadow that opens it is a circle of `bite` times
   * the face's radius, its centre `shiftX`, `shiftY` times that radius from the face's own (y
   * down: the shadow comes from the top trailing side, so the crescent opens towards the bottom
   * leading one, as the mockup draws it). Nothing of that circle is ever painted:
   * `moonCrescentPath` returns the lune between the two edges, and the sky is simply not covered.
   */
  moonCrescent: { bite: 0.95, shiftX: 0.35, shiftY: -0.23 },
  /**
   * The moon's glow, as it is drawn around the crescent (`at` is a share of the half-diagonal of
   * the moon's square, as in `moon`): the pale blue of `skyLights.moonHalo`, even under the
   * crescent, falling to nothing at the edge. It replaces the bright face of `moon` in the
   * drawing: the face is the crescent now, and only the crescent.
   */
  moonGlow: [
    { at: 0, alpha: 0.35 },
    { at: 0.15, alpha: 0.35 },
    { at: 0.32, alpha: 0.1 },
    { at: 0.6, alpha: 0 },
  ],
  /**
   * The sun's wide halo around its disc (the mockup's `.sun::before`, D142; ui-award `.sky .sun i`,
   * D88): a disc of the halo's tint whose opacity falls from 0.62 at the centre to nothing at two
   * thirds of its radius (`at` is a share of it). D88's halo (0.92 over 170 points) washed the
   * whole top of the screen and swallowed the sun.
   */
  halo: [
    { at: 0, alpha: 0.62 },
    { at: 0.38, alpha: 0.18 },
    { at: 0.66, alpha: 0 },
    { at: 1, alpha: 0 },
  ],
} as const;

/**
 * The enriched sky of the award redesign (ui-award `K.sky`, `.sun`, `.haze`, `.grain`; D88).
 *
 * - `halo`: how far the halo reaches from the sun's centre, in points (the mockup's `.sun::before`,
 *   107 points, D142), scaled by the hour: 1.1 with
 *   the sun high, up to 1.7 as it sets and 1.05 as it rises (the mockup's `day`, `sunset`, `dawn`).
 * - `haze`: a band of light over the horizon, from half the screen down 36 % of it, brightest at
 *   55 % of the band: the horizon's colour lifted towards a warm white (`hazeLight`) by day, barely
 *   at night; 0.6 opaque by day, 0.35 at night (the mockup's `day` and `night`).
 * - `grain`: a very fine noise over the sky so that its gradient never bands: a tile of 200 × 200
 *   grey levels made by the app itself (no picture shipped), one texel per point, lightening and
 *   darkening by at most `strength / 2`. Since « le jardin sur l'eau » (D142) it is a dither of
 *   ONE level out of 255 and nothing more: the sky is smooth. The 0.14 of D88 (the mockup's
 *   `feTurbulence` under `soft-light` at 0.55) was made to hide the bands of a gradient, and on
 *   the owner's iPhone it read as a rough-cast wall (critique of 6 December 2026, point 2).
 */
export const skyEnrichment = {
  halo: { reach: 107, high: 1.1, setting: 1.7, rising: 1.05 },
  haze: {
    top: 0.5,
    height: 0.36,
    peakAt: 0.55,
    alphaDay: 0.6,
    alphaNight: 0.35,
    liftDay: 0.55,
    liftNight: 0.1,
  },
  grain: { size: 200, strength: 2 / 255, seed: 4 },
} as const;

/**
 * The sky of a garden without water (ui-award `dry` and `drydark`, planche-02 « Dix jours sans
 * eau », D90): « le ciel grisonne avec le jardin ». A slate top, a grey-beige middle, a pale sand
 * horizon; in the night appearance the same, dimmed. Its haze and how much of the clouds stays.
 * `grain`: the share of the sky's grain (`skyEnrichment.grain`) that stays on this grey: the grain
 * is tuned to hide the bands of a blue gradient, and on a flat grey it showed as dust on the
 * owner's iPhone (capture of 5 December 2026, D112).
 */
export const droughtSkies = {
  light: {
    top: '#8FA3B2',
    mid: '#D6D3C6',
    low: '#EBDFC6',
    haze: '#ECDEC4',
    hazeAlpha: 0.7,
    cloud: 0.5,
    grain: 0.35,
  },
  dark: {
    top: '#232B33',
    mid: '#5E5F5B',
    low: '#7A705F',
    haze: '#968C78',
    hazeAlpha: 0.3,
    cloud: 0.12,
    grain: 0.35,
  },
} as const;

/**
 * The lake the garden rests on, and the bare earth before its first water (maquette « accueil
 * v2 » of 6 December 2026, `planche-accueil-avant-apres.jpg` and
 * `accueil-option/planche-accueil-etats.jpg`, D142). The mockup's own values, rendered by the
 * app's scene (`gen/accueil-v2/tools/jobs.py`, `MD`, `MN`, `GROUND_BARE`, `GROUND_DRY`).
 *
 * - `water.day` and `water.night`: the water near the viewer (`near`, deep), the water at the
 *   horizon (`far`, pale), the tint the garden's reflection takes (`tint`), the light of the
 *   lying ripples (`glint`, added) and the line of light where the water meets the sky
 *   (`horizon`, added). `reflect`: how much of the reflection shows over the water's own colour.
 * - `water.takesSky`: how far the water goes towards the sky it reflects — the near water towards
 *   the top of the sky, the far water towards its middle, where the horizon is. Without this the
 *   lake kept the colours of ten o'clock and of half past nine at night and nothing else: at dawn
 *   and at sunset, between the two, it turned a muddy grey under a sky of fire.
 * - `bed`: when the water is not there, the bed of the lake (maquette « sol-nuit », direction A,
 *   « le lit du lac », validated by the owner on 15 December 2026, D165): bare before the first
 *   water (`bare`, wind ripples) and dry when the garden thirsts (`dry`, mud cracks). See `bed`.
 */
export const lakeColors = {
  water: {
    day: {
      near: '#6C9FB8',
      far: '#BDD5E0',
      tint: '#9CBCCB',
      glint: '#262A2C',
      horizon: '#1C1C1A',
      reflect: 0.78,
    },
    night: {
      near: '#0E1830',
      far: '#2A2D52',
      tint: '#C7D2F2',
      glint: '#15192A',
      horizon: '#1A1B2C',
      reflect: 0.85,
    },
    takesSky: { near: 0.35, far: 0.55 },
    /**
     * The sun's own reflection on the water, under it (maquette « accueil v2 » : « un soleil net
     * avec son halo, son reflet sur l'eau sous lui »): the colour added along the path, how wide
     * the path is at the horizon as a share of the screen's width, and how much wider it grows
     * as it comes towards the viewer. The path is broken by the lying ripples, as water is.
     */
    glitter: { color: '#5A5038', width: 0.085, spread: 2.6 },
    /** Nothing added: the ripples and the sun's path are added to the water, so no light is black. */
    nothing: '#000000',
  },
  /**
   * The lake's bed (D165, `gen/sol-nuit/NOTES.md`, the mockup's `tool/look.js`). By night an indigo
   * of the sky's and the lake's family, darker than the sky at the horizon; by day the sand keeps
   * its colour. `near`: close to the viewer (the foot of the screen); `far`: at the horizon;
   * `light`: what the ripples or the plates' edges catch on the moon's (or the sun's) side;
   * `shade`: their other side, the cracks, the island's contact shadow.
   * - `glow`: the pale light of the moon (the sun by day) on the bed, under it: its colour and how
   *   much of it, at the middle of its ellipse.
   * - `amount`: how much of the light the relief takes (`light`), how much of the shade (`shade`).
   * - `contact`: the island's shadow on the bed, a tight dark foot (`near`) and a wide soft shade
   *   (`wide`), as shares of the shade colour where the bed meets the island.
   * - `dusk`: at dawn and at sunset (D165, past the mockup, whose foot stayed brown-mauve) the bed
   *   takes the tones of the hour instead of passing through a muddy brown: its near part goes
   *   towards the top of the sky (`near`, a share), its far part towards the middle of the sky
   *   (`far`), and the light on the ridges towards the bottom of the sky, the low sun's (`light`).
   *   From the sand to the indigo the bed goes by `via`, a pale mauve: the colour of a dusk on a
   *   dry bed, light enough that the way down from it never passes a brown.
   */
  bed: {
    night: {
      bare: { near: '#191729', far: '#242139', light: '#C2BEDA', shade: '#0A0818' },
      dry: { near: '#15142A', far: '#201F3A', light: '#BCC3E6', shade: '#06061A' },
      glow: { color: '#7F8CCB', opacity: 0.14 },
      amount: { light: 0.38, shade: 0.55 },
      contact: { near: 0.7, wide: 0.35 },
    },
    day: {
      bare: { near: '#C9AE86', far: '#DCCAA6', light: '#FFF6E2', shade: '#7E6243' },
      dry: { near: '#C5AE8A', far: '#D8C8AA', light: '#FFF8E8', shade: '#7A5E42' },
      glow: { color: '#FFF1D6', opacity: 0.1 },
      amount: { light: 0.85, shade: 0.75 },
      contact: { near: 0.5, wide: 0.22 },
    },
    dusk: { near: 0.3, far: 0.45, light: 0.7, via: '#A99AB2' },
    /** The black the flat bed lays over its masks to keep less of their light (`still-bed`). */
    maskOut: '#000000',
  },
} as const;

/**
 * The fixed colours of the sky's lights (the mockup's `.sky-sun`, `.sky-moon`, stars, water):
 * the white core of the sun, the moon's face, the stars' warm white, the water's own blue before
 * the sky tints it, the fireflies' gold, the light of a growth's ripple.
 */
export const skyLights = {
  sunCore: '#FFFBF0',
  sunWarm: '#FFF6E0',
  moonFace: '#F4F0E4',
  moonHalo: '#BECDFF',
  star: '#FFF8E8',
  water: '#9FE3EE',
  waterNight: '#1A6B85',
  firefly: '#FFEB73',
  ripple: '#CCF5FF',
  growGlow: '#FFF2C4',
  /** The ring at the foot of the growing plant (`garden.js` buildGrowth): pale gold. */
  growRing: '#FFED9E',
  /** The line of the ring of light on the growing plant (ui-award `.pin i`: white at 95 %, D90). */
  growRingLine: '#FFFDF5',
  bird: '#2A3140',
  cloud: '#FFFFFF',
  /** The warm white the horizon's haze is lifted towards (ui-award `day` haze). */
  hazeLight: '#FFF6E4',
  /** The soft shadow under the island, and the wings of the butterflies. */
  islandShadow: '#000000',
  butterflies: ['#FFF1C9', '#FFC9D8', '#FFF9EF', '#F6D36B'],
  leaves: ['#8FB85A', '#B5C96A', '#D9B45A'],
} as const;

/**
 * Below this relative luminance of the sky's top, the sky counts as night for what floats on it:
 * the glass and its words take their night values (the mockup's `theme`).
 */
export const SKY_NIGHT_LUMINANCE = 0.16;
