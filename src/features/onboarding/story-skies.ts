/**
 * One sky per page of the garden's story, like a day (maquette « La première goutte », renders 09
 * to 14, approved by the owner on 29 November 2026; docs/DECISIONS.md, D61): dawn on the bare
 * earth, morning when the water flows, the golden afternoon of the complete garden, the grey of
 * the thirst, the ash of the dead earth, and the dawn again when it revives. The colours are
 * `storySkies` (src/ui); this file says which page has which sky and how one becomes the next.
 *
 * The sky changes when a page is chosen, on a clock, in 1.4 s: never with the finger (owner: a
 * page turned fast must not rush the world). The skies are layers laid one over the other in the
 * order of the pages, each at an opacity read from one number, `at` (2.4 is 40 % of the way from
 * the third sky to the fourth): opacity only, on the UI thread.
 */

import { introNightSkies, motion, storySkies, type StorySky, type StorySkyName } from '@/ui';

import type { OnboardingPage } from './pages';
import { clamp } from './story-math';

/**
 * The skies of the day, as layers in the order of the day: dawn, morning, golden afternoon, the
 * grey of the thirst, the ash of the dead earth, and the dawn again.
 */
export const PAGE_SKIES: readonly StorySkyName[] = [
  'dawn',
  'morning',
  'afternoon',
  'thirst',
  'ash',
  'dawnAgain',
];

/**
 * The place among those layers of each page of the flow that has a sky of the day (D81: the
 * drought is one page). The fourth page, « Si tu arrêtes de lire, il se dessèche », rests on the
 * ash: chosen, its sky walks from the afternoon through the thirst to the ash in one crossfade,
 * as the garden dries 3, 6, 10 then 14 days. The pages after them keep the last.
 */
export const PAGE_SKY_PLACES: readonly number[] = [0, 1, 2, 4, 5];

/**
 * The sky the presentation comes back to after the deep water and the friends' golden hour (D98:
 * « une seule lumière »): the morning of the second page, under « Tu lis l'arabe ? » and the last
 * page, as the mockup's page 11 (`intro-11`: the day sky, the garden of a month, a sheet of glass).
 */
export const RETURN_SKY: StorySkyName = 'morning';

/**
 * The colours of a page's sky in an appearance: the day's own sky, and at night the presentation's
 * one night over the four skies of the day (`introNightSkies`, D110), the dawns their own.
 */
export function introSkyColors(name: StorySkyName, appearance: 'light' | 'dark'): StorySky {
  const nights: Partial<Record<StorySkyName, StorySky>> = introNightSkies;
  return (appearance === 'dark' ? nights[name] : undefined) ?? storySkies[name][appearance];
}

/** How many pages of the flow, from the first, stand under a sky of the day. */
export const DAY_SKY_PAGES = PAGE_SKY_PLACES.length;

/**
 * The skies of the short presentation (D113): those of the day, then the morning of the goal laid
 * over them, so that the dawn again of the revived page becomes that morning in one crossfade
 * (the layers are stacked in order: going back down the list would cross the ash and the thirst).
 */
export const SHORT_FLOW_SKIES: readonly StorySkyName[] = [...PAGE_SKIES, RETURN_SKY];

/**
 * The places among the skies of the pages that stand under a sky of the day: the four pages' own
 * (`skyPlace`, D113), or the eleven pages' `PAGE_SKY_PLACES`.
 */
export function daySkyPlaces(pages: readonly OnboardingPage[]): readonly number[] {
  const own = pages.map((page) => page.skyPlace);
  if (own.length > 0 && own.every((place) => place !== undefined)) return own as number[];
  return PAGE_SKY_PLACES;
}

/** The skies a flow's places are counted in: the four pages add the morning of the goal. */
export function skiesOf(places: readonly number[]): readonly StorySkyName[] {
  return places.some((place) => place >= PAGE_SKIES.length) ? SHORT_FLOW_SKIES : PAGE_SKIES;
}

export const SKY_MOTION = {
  /**
   * A sky becomes the next in 1.4 s, slow at both ends: something that changes on screen, not
   * something that enters (animate skill › Easing: `ease-in-out` for what morphs in place). Long
   * for an interface, on purpose: it is the light of the day turning (deviation 229).
   */
  fadeMs: 1400,
  /** With Reduce Motion the crossfade stays (it moves nothing), shorter. */
  reducedFadeMs: 600,
  /** The strong ease-in-out of the animate skill: cubic-bezier(0.77, 0, 0.175, 1). */
  curve: motion.curves.inOut,
} as const;

/**
 * The place of a page's sky among the layers, for the places of a flow (`daySkyPlaces`): its own
 * for the pages under a sky of the day, the last one's after them. No default parameter: a worklet
 * must not read a captured name there (D71).
 */
export function skyIndexIn(page: number, places: readonly number[]): number {
  'worklet';
  const index = Math.max(0, Math.min(places.length - 1, Math.round(page)));
  return places[index] ?? PAGE_SKIES.length - 1;
}

/** The place of a page's sky among the layers: its own for the story's pages, the last after. */
export function skyIndexOfPage(page: number): number {
  'worklet';
  return skyIndexIn(page, PAGE_SKY_PLACES);
}

/**
 * How much a layer shows for a place `at` among the skies. The layers are stacked in order, so a
 * layer is whole once `at` has reached it: the one above then fades in over it, and two skies are
 * never both half transparent (no dark seam in the middle of a crossfade).
 */
export function skyLayerOpacity(layer: number, at: number): number {
  'worklet';
  return layer === 0 ? 1 : clamp(at - (layer - 1));
}

/**
 * Whether the app's name, at the top, is written in light ink on a sky: on the dawn by day (its
 * top is the end of the night), and on every sky of the dark appearance. The phone's status bar
 * follows the same answer.
 */
export function isSkyTopDark(sky: StorySkyName, appearance: 'light' | 'dark'): boolean {
  return appearance === 'dark' || sky === 'dawn';
}

/**
 * Where the words sit on a sky, as shares of the screen's height (top, bottom), on every iPhone
 * from the SE to the Pro Max and in the web export, which has no safe areas
 * (`__tests__/story-skies.test.ts` checks them against the layout): the contrast of each ink is
 * measured over its whole band.
 */
export const SKY_TEXT_BANDS = {
  /** The app's name. */
  name: [0.01, 0.12],
  /** The basmala written in gold on the first page. */
  basmala: [0.06, 0.22],
  /** The recited line under the mark, above the garden (pages 2 to 5; D81). */
  line: [0.06, 0.18],
  /** The title and its sentence. */
  title: [0.66, 0.86],
  sentence: [0.7, 0.93],
  /** The hint to swipe, on the first page. */
  hint: [0.84, 0.95],
} as const;
