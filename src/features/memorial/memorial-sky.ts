import { useMemo } from 'react';
import { useColorScheme } from 'react-native';

import {
  gardenLifeOf,
  LIFE,
  skyPhaseAt,
  skyStateAt,
  type GardenLife,
  type SkyState,
} from '@/features/garden';
import { useSkyHour } from '@/features/home/use-sky-chrome';
import { memorialSkies, useReducedMotion, type MemorialMood } from '@/ui';

import { MEMORIAL_SCREEN_CONFIG } from './config';

/** Before this hour of the mockup's day a daylight sky is the dawn; after it, the dusk. */
const AFTERNOON_FROM = 12.5;

/**
 * The mood of the memorial sky at an hour of the mockup's day (`skyHourAt`): never the bright blue
 * of noon (the mockup's rule « La lumière »: dawn, night or dusk). The morning is the dawn, the
 * afternoon and the golden hour the dusk, the night the night. In Dark Mode, always the night
 * (dark-mode.md › Best practices: respect the person's choice; the owner's « crépuscule »).
 */
export function memorialMoodAt(hour: number, isDarkMode: boolean): MemorialMood {
  if (isDarkMode) return 'night';
  const phase = skyPhaseAt(hour);
  if (phase === 'night') return 'night';
  if (phase === 'sunset') return 'dusk';
  return hour % 24 < AFTERNOON_FROM ? 'dawn' : 'dusk';
}

export interface MemorialSky {
  readonly mood: MemorialMood;
  /** The gradient, top to bottom. */
  readonly colors: { readonly top: string; readonly mid: string; readonly low: string };
  /** The words and the glass: the night values under the night sky. */
  readonly appearance: 'light' | 'dark';
  /** The light on the garden: the home sky at the mood's hour (`gardenLightHour`). */
  readonly gardenSky: SkyState;
  /**
   * The lights behind the garden (sun, moon, stars): those of the garden's hour, but for the
   * twilight, whose first stars come out after the sun has set (`twilightLightsHour`).
   */
  readonly lightsSky: SkyState;
  /**
   * What lives in the garden: only the slow grains of light at night (no petals that fall, no
   * birds, no butterflies: the mockup's rules), none with Reduce Motion.
   */
  readonly life: GardenLife;
}

export function memorialSkyOf(mood: MemorialMood, isMotionReduced: boolean): MemorialSky {
  const still = gardenLifeOf([], { isLowPower: false, isMotionReduced: true });
  return {
    mood,
    colors: memorialSkies[mood],
    appearance: mood === 'night' || mood === 'twilight' ? 'dark' : 'light',
    gardenSky: skyStateAt(MEMORIAL_SCREEN_CONFIG.gardenLightHour[mood]),
    lightsSky: skyStateAt(
      mood === 'twilight'
        ? MEMORIAL_SCREEN_CONFIG.twilightLightsHour
        : MEMORIAL_SCREEN_CONFIG.gardenLightHour[mood],
    ),
    life: {
      ...still,
      fireflies: mood === 'night' && !isMotionReduced ? LIFE.fireflies : 0,
      leaves: 0,
    },
  };
}

/**
 * The memorial sky of the real sun's hour (the home's clock, D51), kept current; or one mood at
 * every hour: the shared khatma keeps the still twilight of the award redesign (D94), whose light
 * words read in both appearances.
 */
export function useMemorialSky(fixedMood?: MemorialMood): MemorialSky {
  const hour = useSkyHour();
  const isDarkMode = useColorScheme() === 'dark';
  const isMotionReduced = useReducedMotion();
  return useMemo(
    () => memorialSkyOf(fixedMood ?? memorialMoodAt(hour, isDarkMode), isMotionReduced),
    [fixedMood, hour, isDarkMode, isMotionReduced],
  );
}
