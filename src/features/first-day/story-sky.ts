/**
 * The sky the first day is told under (D150): the dawn of the bare earth, the morning of the
 * water and of time, the grey of the drought day after day, then the real hour of the home once
 * the story is back at day one. Pure: the skies are the home's own (`chromeOf`, the veils that
 * keep the words readable at every hour), only blended.
 */

import { mixHex, skyStateAt, type Appearance, type SkyState } from '@/features/garden';
import { chromeOf, type SkyChrome } from '@/features/home';
import { firstDayShapes } from '@/ui';

import { FIRST_DAY_HOURS, FIRST_DAY_LOOK } from './config';
import type { StorySky } from './story';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function blendSky(a: SkyState, b: SkyState, t: number): SkyState {
  const body = (x: SkyState['sun'], y: SkyState['sun']) => ({
    x: lerp(x.x, y.x, t),
    y: lerp(x.y, y.y, t),
    on: lerp(x.on, y.on, t),
  });
  return {
    ...(t < 0.5 ? a : b),
    hour: lerp(a.hour, b.hour, t),
    top: mixHex(a.top, b.top, t),
    mid: mixHex(a.mid, b.mid, t),
    low: mixHex(a.low, b.low, t),
    stars: lerp(a.stars, b.stars, t),
    night: lerp(a.night, b.night, t),
    sunColor: mixHex(a.sunColor, b.sunColor, t),
    sunIntensity: lerp(a.sunIntensity, b.sunIntensity, t),
    hemiSky: mixHex(a.hemiSky, b.hemiSky, t),
    hemiGround: mixHex(a.hemiGround, b.hemiGround, t),
    hemiIntensity: lerp(a.hemiIntensity, b.hemiIntensity, t),
    shadow: lerp(a.shadow, b.shadow, t),
    sun: body(a.sun, b.sun),
    moon: body(a.moon, b.moon),
    sunDirection: [
      lerp(a.sunDirection[0], b.sunDirection[0], t),
      lerp(a.sunDirection[1], b.sunDirection[1], t),
      lerp(a.sunDirection[2], b.sunDirection[2], t),
    ],
    water: mixHex(a.water, b.water, t),
    sunTint: mixHex(a.sunTint, b.sunTint, t),
    cloud: lerp(a.cloud, b.cloud, t),
    sunHalo: lerp(a.sunHalo, b.sunHalo, t),
    haze: mixHex(a.haze, b.haze, t),
    hazeAlpha: lerp(a.hazeAlpha, b.hazeAlpha, t),
    grain: lerp(a.grain ?? 1, b.grain ?? 1, t),
  };
}

/**
 * The dawn of the story (D150): its colours and its low sun as the home draws them at that hour,
 * but the garden lit by the morning. The dawn's own light grazes the plain and its night share
 * casts the still picture: the bare earth came out a dull brown, where the validated mockup and the
 * still picture are a warm light sand. No night share, so no night cast, no velvet clouds.
 */
export function dawnInMorningLight(): SkyState {
  const dawn = skyStateAt(FIRST_DAY_HOURS.dawn);
  const morning = skyStateAt(FIRST_DAY_HOURS.day);
  return {
    ...dawn,
    night: 0,
    stars: 0,
    sunColor: morning.sunColor,
    sunIntensity: morning.sunIntensity,
    hemiSky: morning.hemiSky,
    hemiGround: morning.hemiGround,
    hemiIntensity: morning.hemiIntensity,
    shadow: morning.shadow,
    sunDirection: morning.sunDirection,
  };
}

/**
 * Two skies blended, `t` from 0 (`a`) to 1 (`b`). The veils under the words are the thicker of
 * the two: each was worked out for its own sky to keep the words at 4.5:1, and a blend in between
 * must not read worse than either end (judgment; measured on the render, D150).
 */
export function blendChrome(a: SkyChrome, b: SkyChrome, t: number): SkyChrome {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const near = t < 0.5 ? a : b;
  return {
    ...near,
    sky: blendSky(a.sky, b.sky, t),
    headerVeil: Math.max(a.headerVeil, b.headerVeil),
    footVeil: Math.max(a.footVeil, b.footVeil),
    footVeilClose: Math.max(a.footVeilClose, b.footVeilClose),
    chipVeil: Math.max(a.chipVeil, b.chipVeil),
    panelVeil: Math.max(a.panelVeil, b.panelVeil),
  };
}

/** What lies under the story's instruction and thread: the bare or dry earth, or the lake. */
export type StoryFootGround = 'earth' | 'lake';

/**
 * The sky a moment of the story is told under. `now`: the home's sky of the real hour, which the
 * goal's moment shows so that the home is already there when the sheet goes down. `ground`: what
 * lies under the instruction and the thread, which decides the veil they need.
 */
export function storyChromeOf(
  sky: StorySky,
  device: Appearance,
  now: SkyChrome,
  ground: StoryFootGround = 'earth',
): SkyChrome {
  if (sky.kind === 'now') return now;
  const told = toldChromeOf(sky, device);
  // The instruction and the thread lie on the earth or the lake, darker than the sky the home's
  // own foot veil is worked out on: the veil the ground needs (measured, D150). In Dark Mode, in
  // the night's own blue rather than a neutral black (D152: the entrance's night).
  const footVeil = Math.max(told.footVeil, firstDayShapes.footVeil[told.appearance][ground]);
  return told.appearance === 'dark'
    ? { ...told, footVeil, footVeilTone: 'shade' }
    : { ...told, footVeil };
}

/** The sky's colours drained `share` of the way into the night (Dark Mode's drought, D152). */
function drainedIntoNight(chrome: SkyChrome, night: SkyState, share: number): SkyChrome {
  const sky = chrome.sky;
  return {
    ...chrome,
    sky: {
      ...sky,
      top: mixHex(sky.top, night.top, share),
      mid: mixHex(sky.mid, night.mid, share),
      low: mixHex(sky.low, night.low, share),
      haze: mixHex(sky.haze, night.haze, share),
    },
  };
}

function toldChromeOf(sky: Exclude<StorySky, { kind: 'now' }>, device: Appearance): SkyChrome {
  switch (sky.kind) {
    case 'dawn':
      return chromeOf(dawnInMorningLight(), device);
    case 'sunrise':
    case 'day':
      return chromeOf(skyStateAt(FIRST_DAY_HOURS.day), device);
    case 'drought': {
      const day = skyStateAt(FIRST_DAY_HOURS.day);
      const green = chromeOf(day, device);
      const dulled = chromeOf(day, device, { isDrought: true });
      const grey =
        dulled.appearance === 'dark'
          ? drainedIntoNight(
              dulled,
              chromeOf(skyStateAt(FIRST_DAY_HOURS.night), device).sky,
              FIRST_DAY_LOOK.darkDroughtNight,
            )
          : dulled;
      if (sky.share <= 0) return green;
      const blended = blendChrome(green, grey, sky.share);
      // The thirst ink of « 14 jours sans lecture » is on the screen from the first day: its veil.
      return { ...blended, headerVeil: Math.max(green.headerVeil, grey.headerVeil) };
    }
  }
}
