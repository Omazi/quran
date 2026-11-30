import { useMemo } from 'react';
import { useColorScheme } from 'react-native';

import {
  chromeAppearanceOf,
  skyForAppearance,
  skyHourAt,
  skyStateAt,
  type Appearance,
  type SkyState,
} from '@/features/garden';
import { screenCheckClock } from '@/features/screen-check/pinned-clock';
import { sunNoticeAt, type SunNotice } from '@/domain/sun';
import { useSunMoment } from '@/features/sky-clock';
import { colorValuesFor, gardenUnderGlass, glassVeilMinimum, scrollEdgeShade } from '@/ui';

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
  /** Opacity of the glass's tint where the app draws it: chips, and the panel. */
  readonly chipVeil: number;
  readonly panelVeil: number;
  /**
   * The callout pinned to the growing plant (home design B): it lies on the garden, not on the
   * sky, so its tint is chosen over the garden's colours (`gardenUnderGlass`), never thinner than
   * the panel's.
   */
  readonly calloutVeil: number;
}

/** Pure: the sky and the device's appearance in, the appearance and the glass out. */
export function chromeOf(hourSky: SkyState, device: Appearance): SkyChrome {
  const sky = skyForAppearance(hourSky, device);
  const appearance = chromeAppearanceOf(sky.theme, device);
  const colors = colorValuesFor(appearance);
  const behind = skyBehind(sky);
  // The sun's halo over the date and the title (owner's brief, 29 November 2026): the veil behind
  // them thickens until they read, at every hour.
  const halo = sunHaloBehindTitle(sky);
  const header = halo === null ? behind.header : [...behind.header, halo];
  const text = (color: string) => ({ color, minimum: TEXT_CONTRAST });
  // Light words over the sky: the mockups' blue shade behind them (D88).
  const isShade = appearance === 'dark';
  return {
    sky,
    appearance,
    headerVeil: veilOpacityFor(
      header,
      isShade ? scrollEdgeShade : colors.glassVeil,
      // The drought's line takes the thirst's ink (rendu 4.7): it must read too.
      [
        text(colors.heading),
        text(colors.thirst),
        { color: colors.heading, minimum: LARGE_TEXT_CONTRAST },
      ],
      isShade ? glassVeilMinimum.titleShade[appearance] : glassVeilMinimum.header[appearance],
    ),
    headerVeilTone: isShade ? 'shade' : 'glass',
    footVeil: veilOpacityFor(
      behind.panel,
      colors.glassVeil,
      [text(colors.heading)],
      glassVeilMinimum.foot[appearance],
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
    calloutVeil: veilOpacityFor(
      gardenUnderGlass,
      colors.glassVeil,
      [text(colors.heading), text(colors.muted)],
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

/** The sky of the real sun's hour and what floats over it (maquette-wow, js/sky.js; D51). */
export function useSkyChrome(clock?: Clock): SkyChrome {
  const hour = useSkyHour(clock);
  const device: Appearance = useColorScheme() === 'dark' ? 'dark' : 'light';
  return useMemo(() => chromeOf(skyStateAt(hour), device), [hour, device]);
}

/**
 * What the real sun is doing near sunrise and sunset, for the line above the home title (v3):
 * read from the same clock and the same place as the sky, so the line and the sky never disagree.
 */
export function useSunNotice(clock: Clock = systemClock): SunNotice | null {
  const { instant, place } = useSunMoment(clock);
  return useMemo(() => sunNoticeAt(instant, place), [instant, place]);
}
