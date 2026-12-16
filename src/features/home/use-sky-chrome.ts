import { useMemo } from 'react';
import { useColorScheme } from 'react-native';

import {
  chromeAppearanceOf,
  mixHex,
  skyForAppearance,
  skyInDrought,
  skyHourAt,
  skyStateAt,
  type Appearance,
  type SkyState,
} from '@/features/garden';
import { bedBehindFoot } from '@/features/garden/garden3d/ground-bed';
import type { GroundKind } from '@/features/garden/garden3d/lake-look';
import { screenCheckClock } from '@/features/screen-check/pinned-clock';
import { sunNoticeAt, type SunNotice } from '@/domain/sun';
import { useSunMoment } from '@/features/sky-clock';
import { colorValuesFor, glassVeilMinimum, scrollEdgeShade } from '@/ui';

import {
  LARGE_TEXT_CONTRAST,
  skyBehind,
  sunHaloBehindTitle,
  TEXT_CONTRAST,
  veilOpacityFor,
} from './sky-contrast';
import type { Clock } from './use-today';

// The check's photographs pin the hour (`-screenCheckHour`), read against the computed sun like
// any clock reading; every other build, the real one.
const systemClock: Clock = screenCheckClock ?? (() => new Date());

/** The clock the sky reads: the check's pinned hour in its build, the real one in every other. */
export const skyClock: Clock = systemClock;

/** What floats over the home garden takes from the sky of the hour. */
export interface SkyChrome {
  readonly sky: SkyState;
  /** The appearance of the glass and its words: the night values over a night sky, or in Dark Mode. */
  readonly appearance: Appearance;
  /**
   * Opacity of the scroll edge veil behind the date and the title (0: none). The date is in the
   * title's colour over the sky: `dateLabel`, made for the peach gradient, reads 3.1:1 on the blue
   * of noon (SKILLS.md, deviation of the home garden).
   */
  readonly headerVeil: number;
  /**
   * What the veil behind the date and the title is made of (ui-award `.veil-top`, D88): under the
   * dark words of a light sky, the glass's warm tint, only where the sky needs it; under the light
   * words of a dawn, a sunset or a night, a deep blue shade, always there (at least 0.26), so that
   * the white title reads as the mockups draw it.
   */
  readonly headerVeilTone: 'glass' | 'shade';
  /**
   * Opacity of the veil at the foot of the screen, under « Aujourd’hui », its gauge and the two
   * buttons, which lie on the sky without glass (rapport ui-complet 4.1): 0 unless the sky of the
   * hour needs it for the words to be read.
   */
  readonly footVeil: number;
  /**
   * The tint of the foot veil: the glass's (the home), or the night's own blue shade (the first
   * day's story in Dark Mode, D152). Absent: the glass.
   */
  readonly footVeilTone?: 'glass' | 'shade';
  /**
   * Opacity of a second veil, laid over the foot veil while the camera is close on the garden (the
   * moment of a return, D128): the island can then pass under « Aujourd’hui » and its count. Thick
   * enough, with the foot veil, for the words to read on anything as dark (or, at night, as light)
   * as the words themselves: the island's brown side, measured at 2.3 to 2.9:1 under the « 6 » of
   * « 6 pages sur 5 », is far from it.
   */
  readonly footVeilClose: number;
  /** Opacity of the glass's tint where the app draws it: chips, and the panel. */
  readonly chipVeil: number;
  readonly panelVeil: number;
  /**
   * The page the sky melts into over its last `skyFadeLength` points, or null when it keeps its own
   * foot (D106; couleurs.md: the day sky dimmed by Dark Mode ended on a dull grey-violet). Only a
   * day sky in Dark Mode: the night sky and the light day are pictures of their own hour.
   */
  readonly pageFoot: string | null;
}

/**
 * Pure: the sky and the device's appearance in, the appearance and the glass out. `isDrought`: the
 * garden has no water, the sky greys with it (D90); the veils are worked out on that grey sky.
 */
export function chromeOf(
  hourSky: SkyState,
  device: Appearance,
  options: { readonly isDrought?: boolean; readonly ground?: GroundKind | 'none' } = {},
): SkyChrome {
  const shownSky = skyForAppearance(hourSky, device);
  const appearance = chromeAppearanceOf(shownSky.theme, device);
  const sky = options.isDrought === true ? skyInDrought(shownSky, appearance) : shownSky;
  const colors = colorValuesFor(appearance);
  const pageFoot = device === 'dark' && hourSky.theme !== 'night' ? colors.canvas : null;
  const behind = skyBehind(sky, pageFoot);
  // The sun's halo over the date and the title (owner's brief, 29 November 2026): the veil behind
  // them thickens until they read, at every hour.
  const halo = sunHaloBehindTitle(sky);
  const header = halo === null ? behind.header : [...behind.header, halo];
  const text = (color: string) => ({ color, minimum: TEXT_CONTRAST });
  // The ink of the drought's line (« 4 jours sans eau », a brown) is written only when the garden
  // thirsts — which is exactly when the sky greys (`skyIsGrey`). The veil carries only the inks
  // that are on the screen (D142): asking for that brown at every hour washed the whole top of a
  // blue sky at 47 % of warm glass, and the day lost its blue (maquette « accueil v2 »).
  const headerInks = [
    text(colors.heading),
    ...(options.isDrought === true ? [text(colors.thirst)] : []),
    { color: colors.heading, minimum: LARGE_TEXT_CONTRAST },
  ];
  // Light words over the sky: the mockups' blue shade behind them (D88).
  const isShade = appearance === 'dark';
  // The words of the foot lie on the ground: on the lake's bed, its colours are behind them (D165;
  // over the lake and with no ground, the sky's, as before).
  const ground = options.ground;
  const foot = ground === 'bare' || ground === 'dry' ? bedBehindFoot(ground, sky) : behind.panel;
  const footVeil = veilOpacityFor(
    foot,
    colors.glassVeil,
    [text(colors.heading)],
    glassVeilMinimum.foot[appearance],
  );
  return {
    sky,
    appearance,
    pageFoot,
    headerVeil: veilOpacityFor(
      header,
      isShade ? scrollEdgeShade : colors.glassVeil,
      headerInks,
      isShade ? glassVeilMinimum.titleShade[appearance] : glassVeilMinimum.header[appearance],
    ),
    headerVeilTone: isShade ? 'shade' : 'glass',
    footVeil,
    footVeilClose: veilOpacityFor(
      [...foot, colors.heading].map((colour) => mixHex(colour, colors.glassVeil, footVeil)),
      colors.glassVeil,
      [text(colors.heading)],
      0,
    ),
    chipVeil: veilOpacityFor(
      behind.header,
      colors.glassVeil,
      [text(colors.heading)],
      glassVeilMinimum.chip[appearance],
    ),
    panelVeil: veilOpacityFor(
      behind.panel,
      colors.glassVeil,
      [text(colors.heading), text(colors.muted), text(colors.water), text(colors.actionTint)],
      glassVeilMinimum.panel[appearance],
    ),
  };
}

/**
 * The hour of the mockup's day now, re-timed on the real sun of the phone's time zone (D51), to
 * the minute; kept up to date while the screen is open and on return (`useSunMoment`).
 */
export function useSkyHour(clock: Clock = systemClock): number {
  const { instant, place } = useSunMoment(clock);
  return useMemo(() => skyHourAt(instant, place), [instant, place]);
}

/**
 * The sky of the real sun's hour and what floats over it (maquette-wow, js/sky.js; D51); grey over
 * a garden without water (D90).
 */
export function useSkyChrome(
  clock?: Clock,
  isDrought = false,
  ground: GroundKind | 'none' = 'none',
): SkyChrome {
  const hour = useSkyHour(clock);
  const device: Appearance = useColorScheme() === 'dark' ? 'dark' : 'light';
  return useMemo(
    () => chromeOf(skyStateAt(hour), device, { isDrought, ground }),
    [hour, device, isDrought, ground],
  );
}

/**
 * What the real sun is doing near sunrise and sunset, for the line above the home title (v3):
 * read from the same clock and the same place as the sky, so the line and the sky never disagree.
 */
export function useSunNotice(clock: Clock = systemClock): SunNotice | null {
  const { instant, place } = useSunMoment(clock);
  return useMemo(() => sunNoticeAt(instant, place), [instant, place]);
}
