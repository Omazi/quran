/**
 * The settings of the first day told by the home (D150). Durations are those of the validated
 * mockup's moments (`gen/entree-v3/jardin/direction.md` › L'introduction du premier jour), or of
 * the app's own motion tokens where the mockup draws a still.
 */

import { motion } from '@/ui';

export const FIRST_DAY_STORY = {
  /** The hizb of the thread, as many as the garden has elements. */
  hizbCount: 60,
  /**
   * The drought shown once the finger leaves. The mockup's 6th screen draws every element bare and
   * says « 14 jours sans lecture »; the garden module's own rules give that picture up to 9 days
   * (bare from 8, elements vanishing from 10, the dead earth at 14: domain/garden/config.ts). The
   * story stops where the picture and the rules agree (D150, deviation 563).
   */
  droughtDays: 9,
} as const;

export const FIRST_DAY_MOTION = {
  /** The channels fill from the basin: the first hizb's water, played whole (first-water.ts). */
  waterFillMs: 1800,
  /** The plain becomes the lake and the day rises with it. */
  floodMs: 1600,
  /** One day without reading, while the finger is off the thread. */
  dayMs: 180,
  /** Once dried, time to read its two sentences before the goal rises. */
  driedReadMs: 3200,
  /** A step made by VoiceOver on the thread counts as a finger lifted after this long. */
  adjustLiftMs: 1400,
  /** How often the sky moves while it changes (its colours are worked out by JavaScript). */
  skyStepMs: 80,
  /** The goal's sheet: the iOS sheet's own curve and time (motion tokens). */
  sheetMs: motion.durationsMs.sheet,
  /** The words of a new moment. */
  wordsMs: motion.durationsMs.small,
  /** Reduce Motion: what moves fades instead, this long. */
  reducedFadeMs: motion.reducedFadeMs,
} as const;

/**
 * The hours of the mockup's day the story is told at (`skyStateAt`): the bare earth at dawn, the
 * water and time in the morning light (the hour the check photographs the home at, 10 h).
 */
export const FIRST_DAY_HOURS = { dawn: 6.4, day: 10, night: 22 } as const;

/**
 * The drought's sky in Dark Mode (D152). The home's own drought sky, dimmed by Dark Mode, is a
 * grey-olive (#232B33 to #7A705F): on the simulator, the 4th moment's sky read as a dull grey next
 * to the entrance's deep indigo night (`entree-nuit.jpg`). In Dark Mode the story drains it this
 * far into the entrance's night (`FIRST_DAY_HOURS.night`): the sky still dims as the garden dries,
 * in the app's own night blue. Its colours only: the garden keeps the drought's light.
 * `darkDroughtBlueMargin`: how much bluer than red and green its top and middle stay (0 to 255).
 */
export const FIRST_DAY_LOOK = { darkDroughtNight: 0.5, darkDroughtBlueMargin: 10 } as const;
