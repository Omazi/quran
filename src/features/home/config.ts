/**
 * Symbols of the home screen. Outline symbols sit beside text, filled ones stand alone in a tile
 * (sf-symbols.md › Design variants). Each comes with its Material equivalent for Android and the
 * web.
 */

import type { GardenElementKind } from '@/domain/garden';
import { motion, spacing, type IconSymbol } from '@/ui';
import { skyLightShapes } from '@/ui/sky-tokens';

import { SKY_BODIES } from '@/features/garden/sky/sky-bodies';

export const HOME_SYMBOLS = {
  /**
   * The streak, v3 (approved on 28 November 2026): the sign of water, not a flame (fire has no
   * place in a garden; the review's "un seul vocabulaire": water, the eight-pointed star, the
   * garden). Outline symbol beside a number (sf-symbols.md › Design variants).
   */
  streak: { ios: 'water.waves', android: 'waves' },
  /** The hizb count, and the dry earth's reassurance (mort.png). */
  leaf: { ios: 'leaf.fill', android: 'eco' },
  /** The leaf in the ring of what grows: an outline, as in the mockup's `.ring .leaf`. */
  leafOutline: { ios: 'leaf', android: 'eco' },
  /** Water: the main button, the ring of the day, "Arrosé depuis". */
  drop: { ios: 'drop.fill', android: 'water_drop' },
  /** « Continuer la lecture » once the day's goal is reached (planche-02: the green steps back). */
  book: { ios: 'book', android: 'menu_book' },
  /** The person, before an account gives an initial. */
  person: { ios: 'person.fill', android: 'person' },
  share: { ios: 'square.and.arrow.up', android: 'ios_share' },
  /**
   * The friend line leads to their garden: `chevron.forward`, which the system mirrors in a
   * right-to-left language (right-to-left.md › Icons; sf-symbols.md › Directional symbols).
   */
  chevron: { ios: 'chevron.forward', android: 'chevron_right' },
  /** Contempler: leave it (the system's close), and the tip's hand (4.12). */
  close: { ios: 'xmark', android: 'close' },
  hold: { ios: 'hand.tap', android: 'touch_app' },
} as const satisfies Record<string, IconSymbol>;

const TREE: IconSymbol = { ios: 'tree.fill', android: 'park' };
const FLOWER: IconSymbol = { ios: 'camera.macro', android: 'local_florist' };
const BIRD: IconSymbol = { ios: 'bird.fill', android: 'flutter_dash' };
const BUILT: IconSymbol = { ios: 'building.columns.fill', android: 'account_balance' };
const LIGHT: IconSymbol = { ios: 'lightbulb.fill', android: 'lightbulb' };
const STONE: IconSymbol = { ios: 'square.grid.2x2.fill', android: 'grid_view' };

/** The symbol of each element of the garden, in the tile of nouveau.png and of "Ajouté au hizb". */
export const ELEMENT_SYMBOLS: Readonly<Record<GardenElementKind, IconSymbol>> = {
  pomegranate: TREE,
  'date-palm': TREE,
  olive: TREE,
  fig: TREE,
  cypress: TREE,
  orange: TREE,
  channels: HOME_SYMBOLS.drop,
  paving: STONE,
  bed: FLOWER,
  'stepping-stones': STONE,
  flowers: FLOWER,
  fountain: HOME_SYMBOLS.drop,
  springs: HOME_SYMBOLS.drop,
  birds: BIRD,
  wall: BUILT,
  trellis: HOME_SYMBOLS.leaf,
  gate: BUILT,
  lanterns: LIGHT,
  butterflies: HOME_SYMBOLS.leaf,
  pavilion: BUILT,
  carpets: STONE,
  cushions: STONE,
  lectern: BUILT,
  roses: FLOWER,
  waterfall: HOME_SYMBOLS.drop,
  'full-bloom': FLOWER,
};

/**
 * The top of the home garden steps aside while the camera glides to the plant (maquette-wow,
 * `growOnReturn`): out in 260 ms, back in 420 ms, rising 10 points (animate skill: under 300 ms
 * out; the return, after the camera, a little slower).
 */
export const HOME_MOTION = { topOutMs: 260, topInMs: 420, topShift: 10, wordsMs: 200 } as const;

/**
 * The home's own words arriving from the launch (D140, second round; mockup `lancement3.js`, k=4:
 * at 1.35 s the camera is still stepping back and nothing of the home is written yet). They are
 * not there at all while the page covers the screen, and they come in a fade over the last of the
 * camera's step back: `after` of it (the mockup's 1.35 s, where nothing is written yet), then
 * `ms`, on the app's entering curve (animate skill › Easing: entering is ease-out), so that they
 * are there as the last of the paper goes. Nothing of this with Reduce Motion, where no camera
 * moves and the page simply fades over the home as it is.
 */
export const LAUNCH_WORDS = { after: 0.58, ms: 320 } as const;

/**
 * Contemplating the garden (award review v3, approved on 28 November 2026; maquette `js/v3.js`).
 * While the finger holds, the interface fades linearly from 100 % to 45 % over the 520 ms of the
 * hold, so that one sees time passing (gestures skill, "Hold gestures are asymmetric"); let go
 * early, it comes back four times faster. Then it leaves in 460 ms (180 with Reduce Motion), the
 * top rising 12 points and the dock sinking 24; the signature arrives 420 ms later in 620 ms,
 * rising 10. Coming back: 460 ms, 80 ms after the tap, on the drawer curve.
 */
export const CONTEMPLATE_MOTION = {
  holdFadeTo: 0.45,
  earlyReleaseRate: 4,
  outMs: 460,
  outReducedMs: 180,
  topShift: 12,
  bottomShift: 24,
  backMs: 460,
  backDelayMs: 80,
  signDelayMs: 420,
  signMs: 620,
  signReducedMs: 200,
  signRise: 10,
  /** The calligraphy of the signature (`.v3-sign svg`: 46), and its date line at 82 %. */
  markSize: 46,
  whenOpacity: 0.82,
  drawer: motion.curves.sheet,
  /**
   * Pulling the contemplated garden down (rendu 4.17; gestures skill: 1:1, release by distance or
   * speed): released beyond `leaveAt` points, or faster than `leaveSpeed` points a second, it leaves;
   * otherwise it comes back on the sheet's spring. It shrinks to `shrinkTo` over `shrinkOver` points.
   */
  pull: { leaveAt: 120, leaveSpeed: 800, shrinkTo: 0.86, shrinkOver: 360 },
  /** The ring under the holding finger (rendu 4.13) fades this fast once let go or held. */
  ringFadeMs: 160,
} as const;

/**
 * The tip « Appuie longuement sur ton jardin pour le contempler » (rendu 4.12; offering-help.md ›
 * Creating tips: short, once, only for those who have not used the feature): it shows once, after
 * the garden has settled `delayMs`, for `visibleMs`, then never again; contemplating or a touch on
 * it retires it at once. It enters as the callout does.
 */
export const CONTEMPLATE_TIP = {
  storageKey: 'home-contemplate-tip-seen',
  delayMs: 1200,
  visibleMs: 8000,
} as const;

/**
 * The drop comes home (planche-02, « La goutte rentre au jardin », D90): at the impact the line of
 * the day moves on, on a spring with no bounce answering in 0.4 s (animate skill › 6: a spring for
 * what moves; apple-design: no bounce for a value), and the words change in a 0.2-second fade; the
 * word of the drop (« Une goutte pour l'oranger ») shows on glass under the title for 2 s, in and
 * out in 0.2 s. Back from reading without a drop (Reduce Motion, nothing grew, the glide stopped),
 * the line and the words move on 0.6 s after the screen is in front again, so the change is seen.
 * With Reduce Motion: no fall and no rings, the line and the words change in 0.2 s.
 */
/**
 * The tip « Appuie longuement… » (rendu 4.12): in 220 ms on the strong ease-out, out in 160 ms;
 * opacity only (animate skill › 5: entering, ease-out; › 7: gentler with Reduce Motion, not none).
 * Kept from the callout it shared them with (design B), which the title replaced (D90).
 */
export const TIP_MOTION = { popMs: 220, fadeMs: 160 } as const;

export const DROP_HOME_MOTION = {
  lineResponseMs: 400,
  wordShowMs: 2000,
  wordFadeMs: 200,
  withoutDropMs: 600,
} as const;

/** The radius of the bright part of a light: where its gradient falls under the glow (`skyLightShapes`). */
function brightRadius(size: number, at: number): number {
  return (size / 2) * Math.SQRT2 * at;
}

/**
 * Where the sun and the moon stand in the home sky (audit A à Z, défauts 17 et 18; maquette
 * avant-apres/01-accueil.jpg and 02-accueil-arabe.jpg, validated by the owner on 4 December 2026):
 * at the trailing end of the friend line, `inset` points from the screen's trailing edge to their
 * centre (the mockup's `.sunp`: 36 from the edge for a 46-point disc), never on the title nor on the
 * friend line. `radius`: the disc as it is seen, its core and its glow, the larger of the sun's
 * (`skyLightShapes.sun`, the stop at 0.085) and the moon's face (the stop at 0.15). `gap`: the least
 * air between the disc and the end of the line beside it; `below`: the air between the bottom of
 * the header and the disc when the line leaves no room beside it (the mockup's Arabic sun).
 */
export const HOME_SKY_BODY = {
  inset: 59,
  radius: Math.ceil(
    Math.max(
      brightRadius(SKY_BODIES.sun.size, skyLightShapes.sun[2].at),
      brightRadius(SKY_BODIES.moon.size, skyLightShapes.moon[2].at),
    ),
  ),
  gap: spacing.xs,
  below: spacing.s5,
} as const;

/**
 * When the invitation to create an account (« Ton jardin est prêt. », the account flow's choice)
 * rises. The owner decided on 5 December 2026 (D118): after the first page read, at the next
 * opening of the app, never during the first launch.
 *
 * - `next-opening` (the value of the app): at a new launch, or a return to the foreground after
 *   the app was in the background, that begins with at least one page already counted. Never the
 *   reader coming back to the home. It waits for the launch's water to have opened, then for the
 *   garden to be quiet (no moment of the garden, no sheet, nothing contemplated, no account flow
 *   already open), then `delayMs`; after a moment of the garden, `afterMomentMs` more, for its
 *   words on glass;
 * - `home-shown`: the first launch's moment, `delayMs` after the new garden is on the screen
 *   (opened from « Créer mon jardin », `?welcome=1`). The garden is put under the threshold's water
 *   as soon as the water covers the screen (0.46 s after « Créer mon jardin », D113), so with 0.8 s
 *   it rises about 1.3 s in, while the threshold's ripple is still opening the water (it ends at
 *   2.06 s);
 * - `water-opened`: the same, `delayMs` after the threshold's water has started to open on the
 *   garden (no threshold: at once).
 *
 * This is the one setting of the moment (D115).
 */
export type AccountInvitationMoment = {
  readonly after: 'home-shown' | 'water-opened' | 'next-opening';
  readonly delayMs: number;
  /** After a moment of the garden: the words on glass that follow it, before the delay starts. */
  readonly afterMomentMs: number;
};

export const ACCOUNT_INVITATION_MOMENT: AccountInvitationMoment = {
  after: 'next-opening',
  // The garden is seen first, a breath after the launch's water has opened (D115: "about 1 s").
  delayMs: 1000,
  // The camera's return, then the two words a moment can leave (the first water, the first goal).
  afterMomentMs: HOME_MOTION.topInMs + 2 * DROP_HOME_MOTION.wordShowMs,
};

/**
 * How wide each digit is in the dock's count face (Fraunces SemiBold, advance in font units, read
 * from `assets/fonts/Fraunces-SemiBold.ttf`; D128). Its digits are proportional: « 40 » is the
 * widest count of two digits, « 11 » the narrowest. Amiri Bold, the Arabic count's face, has
 * tabular digits (532 units each): any count of two digits is as wide there.
 */
export const DAY_COUNT_DIGIT_WIDTHS: Readonly<Record<string, number>> = {
  '0': 1350,
  '1': 937,
  '2': 1236,
  '3': 1130,
  '4': 1257,
  '5': 1175,
  '6': 1237,
  '7': 1055,
  '8': 1234,
  '9': 1243,
};

/**
 * The counts a day can reasonably write (D128): under 100 pages. A count of three digits is
 * still possible; the dock's count may then go above the button, once.
 */
export const DAY_COUNT_REASONABLE_UNDER = 100;
