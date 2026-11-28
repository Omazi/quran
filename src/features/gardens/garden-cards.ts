import { mixHex, skyStateAt } from '@/features/garden';
import { contrastRatio, TEXT_CONTRAST, veilOpacityFor } from '@/features/home/sky-contrast';

/**
 * "Mes jardins", v3 (award review, approved by the owner on 28 November 2026): seven gardens from
 * dawn to night, each card under the sky of its own hour (`skyStateAt`, the same sky as the home
 * garden): 6:36, 9:00, 12:30, 16:00, 17:36, 18:30, 22:30. The palette is the sky (charter).
 */
export const GARDEN_HOURS: readonly number[] = [6.6, 9, 12.5, 16, 17.6, 18.5, 22.5];

/**
 * Where the words of a card sit on its sky: from its top down to the gradient's middle stop, at
 * 58 % of the card (`CARD_GRADIENT`); the words end above it.
 */
const WORDS_REACH = 1;

/** The stops of a card's sky, as the maquette draws it (`.gw-c`: top 0, mid 58 %, low 100 %). */
export const CARD_GRADIENT = { midStop: 0.58 } as const;

export interface CardSky {
  readonly top: string;
  readonly mid: string;
  readonly low: string;
  /** The ink of the words: the darker or the lighter heading, whichever needs the lighter veil. */
  readonly ink: string;
  /**
   * The veil laid under the words, in the colour of the other heading, and its opacity (0 for
   * most hours): at sunset the sky passes from dark to light under the words, and no ink reads
   * on both ends without it (accessibility.md › Vision, 4.5:1).
   */
  readonly veil: string;
  readonly veilOpacity: number;
  /** True under a night sky: the misty garden is drawn darker. */
  readonly isNight: boolean;
  /** The appearance whose heading is the ink: the card's words take it through their role. */
  readonly appearance: 'light' | 'dark';
}

/** The sky of a level's card (level 1 is the dawn), its ink, and the veil its words need. */
export function cardSkyOf(level: number, inks: { dark: string; light: string }): CardSky {
  const hour = GARDEN_HOURS[level - 1];
  if (hour === undefined) {
    throw new RangeError(`There are ${GARDEN_HOURS.length} gardens, not a garden ${level}.`);
  }
  const sky = skyStateAt(hour);
  const behind = [sky.top, mixHex(sky.top, sky.mid, WORDS_REACH)];
  const veilFor = (ink: string, veil: string) =>
    veilOpacityFor(behind, veil, [{ color: ink, minimum: TEXT_CONTRAST }], 0);
  const darkVeil = veilFor(inks.dark, inks.light);
  const lightVeil = veilFor(inks.light, inks.dark);
  const isDark = darkVeil <= lightVeil;
  return {
    top: sky.top,
    mid: sky.mid,
    low: sky.low,
    ink: isDark ? inks.dark : inks.light,
    veil: isDark ? inks.light : inks.dark,
    veilOpacity: isDark ? darkVeil : lightVeil,
    isNight: sky.theme === 'night',
    appearance: isDark ? 'light' : 'dark',
  };
}

/** The colours of a card's words region once its veil is laid: for the tests and the checks. */
export function wordsSurfaces(sky: CardSky): string[] {
  return [sky.top, mixHex(sky.top, sky.mid, WORDS_REACH)].map((colour) =>
    mixHex(colour, sky.veil, sky.veilOpacity),
  );
}

export { contrastRatio };
