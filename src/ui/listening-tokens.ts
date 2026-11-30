/**
 * The sizes of the voice-following view, measured on the validated mockup `docs/design/voix.png`
 * (D39: the validated mockups are the visual reference). Its colours are roles of the one palette
 * (`palette` in tokens.ts, the `follow…` roles), measured for contrast in
 * `src/ui/__tests__/listening-tokens.test.ts`.
 *
 * The recognition screen is not drawn from here: it stays the validated rosette on paper (D27,
 * D29), with the charter's colours.
 */

import { DynamicColorIOS, Platform, useColorScheme, type ColorValue } from 'react-native';

import { useHighContrast } from './device-settings';
import { appColors, palette } from './tokens';

/** Opacities of what the mockups draw faint. Measured on the mockups. */
export const listeningOpacity = {
  /** The verse marks not yet recited on the followed page (voix.png). */
  upcomingMarks: 0.32,
} as const;

/**
 * Sizes of the listening screens, in points, measured on the mockups (390 points wide, the
 * same scale as an iPhone).
 */
export const listeningShape = {
  /** The round buttons above the page, and their touch area (buttons.md › Best practices). */
  sceneButtonDiameter: 40,
  sceneButtonHit: 44,
  /**
   * The followed page: its text as a share of the page's inner width, its line height in em.
   * Amiri Quran (D53): a thirteenth smaller than the old font's share, which it draws larger, on
   * the reader's line of 2.15 em.
   */
  followTextOfWidth: 0.05,
  followLineHeightEm: 2.15,
  /** Its two gold rules, outer and inner, the gap between them, the frame's corners. */
  followOuterRule: 1.5,
  followInnerRule: 1,
  followRuleGap: 3,
  followFrameRadius: 2,
  /** The pill behind a word that is marked. */
  wordPillRadius: 4,
  /** The voice-following bar and its stop button. */
  followBarHeight: 64,
  followStopDiameter: 48,
  /** The bars of its voice meter. */
  meterBarWidth: 3,
  meterBarGap: 4,
  meterHeight: 26,
  /** The word to read again, in the bar, in the Quran font (Amiri Quran: 17 reads like 18). */
  barWordSize: 17,
  /** The symbol on a round button. */
  buttonSymbol: 17,
  /** The soft shadows under the raised buttons and under the bar. */
  raisedShadow: { opacity: 0.08, radius: 8, offsetY: 2, elevation: 2 },
  floatingShadow: { opacity: 0.18, radius: 18, offsetY: 6, elevation: 6 },
} as const;

/**
 * The colour of the words not yet recited. On iOS a dynamic colour, which the system raises to
 * full ink when Increase Contrast is on (color.md › Best practices); elsewhere the device's
 * high-contrast setting, where React Native tells it.
 */
export function useUpcomingInk(): ColorValue {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const isHighContrast = useHighContrast();
  const faint = palette.followUpcomingInk;
  if (Platform.OS === 'ios') {
    return DynamicColorIOS({
      light: faint.light,
      dark: faint.dark,
      highContrastLight: appColors.ink.light,
      highContrastDark: appColors.ink.dark,
    });
  }
  return isHighContrast ? appColors.ink[scheme] : faint[scheme];
}

// ---------------------------------------------------------------------------------------------
// « Reconnaître » on the deep water (D89, award redesign, step 2; added on `work/award-listen`).
// The values of the approved mockup (/home/claude/gen/ui-award, `proto/css/screens.css` › `.deepbg`,
// `proto/js/kit.js` › `K.rosette`, `planche-05-reconnaitre.jpg`). A scene, always dark: the same in
// both appearances. Decoration only, except the chips' words, measured in
// `src/ui/__tests__/listening-tokens.test.ts`.
// ---------------------------------------------------------------------------------------------

/** The deep water behind the listening: a radial light, deeper towards the edges (`.deepbg`). */
export const deepWaterScene = {
  /** The four stops of the water, from its lit centre to its bottom. */
  stops: [
    { offset: 0, color: '#14687A' },
    { offset: 0.34, color: '#0D4853' },
    { offset: 0.66, color: '#082F37' },
    { offset: 1, color: '#041B21' },
  ],
  /** Where the light is: the centre of the ellipse, its two radii, as shares of the screen. */
  centre: { x: 0.5, y: 0.36 },
  radii: { x: 1.2, y: 0.78 },
  /** The caustics (`.caustic`): three soft patches of light on the water. */
  caustics: [
    { x: 0.26, y: 0.22, rx: 0.38, ry: 0.2, color: '#78E6F0', opacity: 0.11 },
    { x: 0.78, y: 0.3, rx: 0.44, ry: 0.22, color: '#78E6F0', opacity: 0.07 },
    { x: 0.5, y: 0.86, rx: 0.6, ry: 0.26, color: '#2896AA', opacity: 0.12 },
  ],
} as const;

/**
 * The rosette of the deep water (`K.rosette`): lines of water that turn to gold when the passage is
 * found, a light behind, rings that carry the voice.
 */
export const waterRosetteColors = {
  water: {
    /** The light behind: its centre, its middle, its edge (`#rg`). */
    haloCentre: '#7FE6F0',
    haloMiddle: '#2FA8B8',
    haloEdge: '#0B3C44',
    /** The lines, from their lit corner to the other (`#rw`). */
    lineFrom: '#B6F3F8',
    lineTo: '#56C7D6',
    /** The thin lines inside. */
    facets: '#E8C987',
  },
  gold: {
    haloCentre: '#FFE9B0',
    haloMiddle: '#D9B160',
    haloEdge: '#0B3C44',
    lineFrom: '#FFF1C9',
    lineTo: '#E2B866',
    facets: '#FFE9B0',
  },
} as const;

/** The three facts under a passage found, on the deep water (`.found .facts span`). */
export const deepChipColors = {
  fill: 'rgba(190, 240, 240, 0.12)',
  edge: 'rgba(190, 240, 240, 0.22)',
  /** Its words: 9.6:1 on the water's lit centre. */
  ink: '#E4F4F2',
} as const;

/** Sizes of the deep-water listening, in points (390-point mockup). */
export const deepListeningShape = {
  /** The facts' chips (`height: 30px; border-radius: 15px`), and their hairline edge. */
  chipHeight: 30,
  chipEdge: 0.5,
  /** The bar at the top: its height under the status bar (`.nav { height: 52px }`). */
  barHeight: 52,
} as const;
