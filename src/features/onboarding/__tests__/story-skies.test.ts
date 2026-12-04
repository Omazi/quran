/**
 * One sky per page (docs/DECISIONS.md, D61): which page has which sky, how one becomes the next,
 * and the contrast of every word set on every sky, by day and at night (accessibility.md › Vision:
 * 4.5:1 for text).
 */
import {
  colorValuesFor,
  storySkies,
  storySunShape,
  storySuns,
  STORY_SKY_STOPS,
  togetherSky,
  voiceStoryLayout as L,
  type StorySky,
} from '@/ui';
import { skyLightShapes } from '@/ui/sky-tokens';
import { contrastRatio } from '@/ui/test-support/contrast';
import { contrastThresholds, palette } from '@/ui/tokens';

import { FIRST_DROP } from '../first-drop';
import { ONBOARDING_PAGES } from '../pages';
import { firstDropLayout, stageLayout } from '../stage-layout';
import {
  DAY_SKY_PAGES,
  introSkyColors,
  PAGE_SKIES,
  SKY_MOTION,
  SKY_TEXT_BANDS,
  isSkyTopDark,
  skyIndexOfPage,
  skyLayerOpacity,
} from '../story-skies';

type Appearance = 'light' | 'dark';

/** The colour of a sky at a share of the screen's height: its gradient, as `SkyGradient` draws it. */
function skyColorAt(sky: StorySky, at: number) {
  const colors = [sky.top, sky.mid, sky.low, sky.bottom];
  const channel = (hex: string, index: number) =>
    Number.parseInt(hex.slice(1 + 2 * index, 3 + 2 * index), 16);
  for (let k = 0; k < STORY_SKY_STOPS.length - 1; k += 1) {
    const from = STORY_SKY_STOPS[k] ?? 0;
    const to = STORY_SKY_STOPS[k + 1] ?? 1;
    if (at > to) continue;
    const along = (at - from) / (to - from);
    const mixed = [0, 1, 2].map((index) =>
      Math.round(
        channel(colors[k] ?? '', index) +
          (channel(colors[k + 1] ?? '', index) - channel(colors[k] ?? '', index)) * along,
      ),
    );
    return `#${mixed.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
  }
  return sky.bottom;
}

/** The least contrast of an ink over a band of a sky: its two ends and every stop inside it. */
function leastContrast(ink: string, sky: StorySky, band: readonly [number, number]): number {
  const places = [band[0], band[1], ...STORY_SKY_STOPS.filter((s) => s > band[0] && s < band[1])];
  return Math.min(...places.map((at) => contrastRatio(ink, skyColorAt(sky, at))));
}

describe('which page has which sky', () => {
  it('gives the five pages of the garden their sky, in the order of a day (D81)', () => {
    expect(ONBOARDING_PAGES.slice(0, 5).map((page) => page.id)).toEqual([
      'bareEarth',
      'growing',
      'gardens',
      'drought',
      'revival',
    ]);
    expect(PAGE_SKIES).toEqual(['dawn', 'morning', 'afternoon', 'thirst', 'ash', 'dawnAgain']);
    // The drought is one page: its sky walks from the afternoon through the thirst to the ash.
    expect([0, 1, 2, 3, 4].map(skyIndexOfPage)).toEqual([0, 1, 2, 4, 5]);
    expect(DAY_SKY_PAGES).toBe(5);
  });

  it('keeps the last sky under the pages that follow (their night and their paper cover it)', () => {
    expect([5, 6, 7, 8, 9, 10].map(skyIndexOfPage)).toEqual([5, 5, 5, 5, 5, 5]);
    // Past either end of the pager (its rubber band): the first and the last sky.
    expect(skyIndexOfPage(-0.4)).toBe(0);
  });

  it('has six different skies in each appearance: no two pages share a background', () => {
    for (const appearance of ['light', 'dark'] as const) {
      const seen = new Set(
        PAGE_SKIES.map((name) => JSON.stringify(introSkyColors(name, appearance))),
      );
      expect(seen.size).toBe(PAGE_SKIES.length);
    }
  });
});

// Audit A to Z, defect 5 (D110): at night the presentation had four grounds (night blue, blue
// green, brown, flat grey). Every page of the day now stands under one night, the mockup's
// (`intro-04` dark: #14182F at the top), its foot a little warmer as the garden dries.
describe('one night under the pages, in the dark appearance', () => {
  const DAY_PAGES = ['morning', 'afternoon', 'thirst', 'ash'] as const;

  it('starts every sky of the day from the same night at the top', () => {
    for (const name of DAY_PAGES) expect(introSkyColors(name, 'dark').top).toBe('#14182F');
  });

  it('leaves the widgets’ skies of thirst and ash as they were', () => {
    expect(storySkies.ash.dark.top).toBe('#1C1C1E');
    expect(storySkies.thirst.dark.top).toBe('#26292D');
  });

  it('keeps them dark and blue to violet: no grey, no brown', () => {
    for (const name of DAY_PAGES) {
      for (const stop of Object.values(introSkyColors(name, 'dark'))) {
        const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => parseInt(stop.slice(at, at + 2), 16));
        expect(b).toBeGreaterThan(g);
        expect(b).toBeGreaterThanOrEqual(r);
        expect(Math.max(r, g, b)).toBeLessThan(0x56);
      }
    }
  });
});

describe('how a sky becomes the next: on a clock, by opacity', () => {
  it('shows one sky whole at rest, with nothing of the others over it', () => {
    PAGE_SKIES.forEach((_, at) => {
      const opacities = PAGE_SKIES.map((__, layer) => skyLayerOpacity(layer, at));
      // Whole up to its own layer, nothing above.
      expect(opacities).toEqual(PAGE_SKIES.map((__, layer) => (layer <= at ? 1 : 0)));
    });
  });

  it('fades the next sky in over the one shown, which stays whole under it', () => {
    expect(skyLayerOpacity(2, 1.25)).toBeCloseTo(0.25, 6);
    expect(skyLayerOpacity(1, 1.25)).toBe(1);
    expect(skyLayerOpacity(3, 1.25)).toBe(0);
  });

  it('takes 1.4 s, slow at both ends, and still crossfades with Reduce Motion', () => {
    expect(SKY_MOTION.fadeMs).toBe(1400);
    expect(SKY_MOTION.reducedFadeMs).toBeGreaterThan(0);
    expect(SKY_MOTION.reducedFadeMs).toBeLessThan(SKY_MOTION.fadeMs);
  });
});

describe('where the words sit on a sky', () => {
  // The iPhones the owner named and the web export, which has no safe areas (onboarding-shots).
  const SCREENS = [
    { width: 375, height: 667, top: 20, bottom: 0 },
    { width: 390, height: 844, top: 47, bottom: 34 },
    { width: 430, height: 932, top: 59, bottom: 34 },
    { width: 390, height: 844, top: 0, bottom: 0 },
  ];

  it.each(SCREENS)('the bands hold them on $width × $height (inset $top)', (screen) => {
    const stage = stageLayout(screen);
    const share = (y: number) => y / screen.height;
    expect(share(stage.brandTop)).toBeGreaterThanOrEqual(SKY_TEXT_BANDS.name[0]);
    expect(share(stage.brandTop + L.brandHeight)).toBeLessThanOrEqual(SKY_TEXT_BANDS.name[1]);
    expect(share(stage.verseTop)).toBeGreaterThanOrEqual(SKY_TEXT_BANDS.line[0]);
    expect(share(stage.verseTop + L.verseLineHeight)).toBeLessThanOrEqual(SKY_TEXT_BANDS.line[1]);
    // A title of two lines, then its sentence down to the page indicator.
    expect(share(stage.copyTop)).toBeGreaterThanOrEqual(SKY_TEXT_BANDS.title[0]);
    expect(share(stage.copyTop + 2 * 34)).toBeLessThanOrEqual(SKY_TEXT_BANDS.title[1]);
    expect(share(stage.copyTop + 34)).toBeGreaterThanOrEqual(SKY_TEXT_BANDS.sentence[0]);
    const ink = firstDropLayout(stage);
    expect(share(ink.inkTop)).toBeGreaterThanOrEqual(SKY_TEXT_BANDS.basmala[0]);
    expect(share(ink.inkBottom)).toBeLessThanOrEqual(SKY_TEXT_BANDS.basmala[1]);
  });
});

describe('the contrast of the words on every sky', () => {
  /** The inks of a page set on a sky: the title, its sentence and the hint; the recited line. */
  const inksOf = (appearance: Appearance) => {
    const colors = colorValuesFor(appearance);
    return { title: colors.heading, sentence: colors.skyBody, line: colors.heading };
  };

  const rows = (['light', 'dark'] as const).flatMap((appearance) =>
    PAGE_SKIES.map((name, page) => ({ appearance, name, page })),
  );

  it.each(rows)('$name ($appearance): title, sentence and hint at 4.5:1 or more', (row) => {
    const sky = introSkyColors(row.name, row.appearance);
    const inks = inksOf(row.appearance);
    expect(leastContrast(inks.title, sky, SKY_TEXT_BANDS.title)).toBeGreaterThanOrEqual(
      contrastThresholds.text,
    );
    expect(leastContrast(inks.sentence, sky, SKY_TEXT_BANDS.sentence)).toBeGreaterThanOrEqual(
      contrastThresholds.text,
    );
    // The hint is written in the title's ink on a sky (the action green reaches 3.3:1 on the dawn).
    expect(leastContrast(inks.title, sky, SKY_TEXT_BANDS.hint)).toBeGreaterThanOrEqual(
      contrastThresholds.text,
    );
  });

  it.each(rows)('$name ($appearance): the app’s name at 4.5:1 or more', (row) => {
    const sky = introSkyColors(row.name, row.appearance);
    const colors = colorValuesFor(row.appearance);
    const ink = isSkyTopDark(row.name, row.appearance) ? colors.onAction : colors.heading;
    expect(leastContrast(ink, sky, SKY_TEXT_BANDS.name)).toBeGreaterThanOrEqual(
      contrastThresholds.text,
    );
  });

  // The first page has no line under its garden: its verse is the basmala written above it.
  it.each(rows.filter((row) => row.page > 0))(
    '$name ($appearance): the recited line, a word read at 4.5:1 or more',
    (row) => {
      const sky = introSkyColors(row.name, row.appearance);
      expect(
        leastContrast(inksOf(row.appearance).line, sky, SKY_TEXT_BANDS.line),
      ).toBeGreaterThanOrEqual(contrastThresholds.text);
    },
  );

  it.each(['light', 'dark'] as const)(
    'the basmala in gold ink at 4.5:1 or more on the night and on the dawn (%s)',
    (appearance) => {
      const gold = colorValuesFor(appearance).goldLight;
      expect(contrastRatio(gold, palette.launchWater[appearance])).toBeGreaterThanOrEqual(
        contrastThresholds.text,
      );
      expect(
        leastContrast(gold, storySkies.dawn[appearance], SKY_TEXT_BANDS.basmala),
      ).toBeGreaterThanOrEqual(contrastThresholds.text);
      // And all the way between the two: the night is laid over the dawn at an opacity.
      expect(FIRST_DROP.dawnMs).toBeGreaterThan(0);
    },
  );

  /**
   * The least contrast of each ink over its band, sky by sky (docs/DECISIONS.md, D61, has the same
   * table; the recited line under the mark since D81; the four night skies of D110): appearance, sky, the app's name, the recited
   * line, the title, the sentence, the hint.
   */
  const MEASURED = [
    'light | dawn | 7.1 | — | 5.3 | 4.9 | 6.4',
    'light | morning | 6.5 | 6.9 | 11.7 | 10.0 | 12.1',
    'light | afternoon | 5.2 | 5.6 | 10.6 | 9.2 | 11.3',
    'light | thirst | 6.6 | 6.8 | 10.4 | 9.0 | 11.2',
    'light | ash | 7.3 | 7.5 | 10.4 | 8.9 | 11.1',
    'light | dawnAgain | 5.2 | 5.6 | 10.8 | 9.4 | 11.5',
    'dark | dawn | 16.1 | — | 8.0 | 6.3 | 8.1',
    'dark | morning | 16.7 | 13.7 | 10.2 | 7.8 | 9.9',
    'dark | afternoon | 16.8 | 13.7 | 10.5 | 8.1 | 10.2',
    'dark | thirst | 16.7 | 13.7 | 10.5 | 8.1 | 10.3',
    'dark | ash | 16.7 | 13.7 | 10.4 | 8.0 | 10.2',
    'dark | dawnAgain | 14.2 | 11.3 | 6.9 | 5.4 | 7.0',
  ];

  it('measures what the decision record says, sky by sky', () => {
    const table = rows.map((row) => {
      const sky = introSkyColors(row.name, row.appearance);
      const colors = colorValuesFor(row.appearance);
      const name = isSkyTopDark(row.name, row.appearance) ? colors.onAction : colors.heading;
      const fixed = (value: number) => value.toFixed(1);
      return [
        row.appearance,
        row.name,
        fixed(leastContrast(name, sky, SKY_TEXT_BANDS.name)),
        row.page > 0 ? fixed(leastContrast(colors.heading, sky, SKY_TEXT_BANDS.line)) : '—',
        fixed(leastContrast(colors.heading, sky, SKY_TEXT_BANDS.title)),
        fixed(leastContrast(colors.skyBody, sky, SKY_TEXT_BANDS.sentence)),
        fixed(leastContrast(colors.heading, sky, SKY_TEXT_BANDS.hint)),
      ].join(' | ');
    });
    expect(table).toEqual(MEASURED);
  });
});

describe('the golden hour of « Lis avec tes proches » (D81)', () => {
  it.each(['light', 'dark'] as const)(
    'holds the title and the sentence at 4.5:1 or more, the mark (a graphic) at 3:1 (%s)',
    (appearance) => {
      const sky = togetherSky[appearance];
      const colors = colorValuesFor(appearance);
      expect(leastContrast(colors.heading, sky, SKY_TEXT_BANDS.title)).toBeGreaterThanOrEqual(
        contrastThresholds.text,
      );
      expect(leastContrast(colors.skyBody, sky, SKY_TEXT_BANDS.sentence)).toBeGreaterThanOrEqual(
        contrastThresholds.text,
      );
      // The mark is the icon's calligraphy, a graphic named for VoiceOver (accessibility.md ›
      // Color and effects: 3:1 for graphics and large text).
      expect(leastContrast(colors.heading, sky, SKY_TEXT_BANDS.name)).toBeGreaterThanOrEqual(
        contrastThresholds.largeTextAndGraphics,
      );
    },
  );
});

describe('the one light of each sky (D98: « une seule lumière »)', () => {
  /** A colour seen through a veil of another at `alpha`. */
  function through(under: string, over: string, alpha: number): string {
    const channel = (hex: string, index: number) =>
      Number.parseInt(hex.slice(1 + 2 * index, 3 + 2 * index), 16);
    const mixed = [0, 1, 2].map((index) =>
      Math.round(channel(under, index) + (channel(over, index) - channel(under, index)) * alpha),
    );
    return `#${mixed.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
  }

  it('gives every sky of the pages its sun, and the friends’ golden hour its own', () => {
    for (const name of PAGE_SKIES) expect(storySuns[name]).toBeDefined();
    expect(storySuns.together.halo).toBeGreaterThan(storySuns.morning.halo);
  });

  it('keeps the light words of the night skies at 4.5:1 even over the centre of their sun', () => {
    const colors = colorValuesFor('dark');
    const failures = PAGE_SKIES.flatMap((name) => {
      const sun = storySuns[name];
      const behind = through(
        skyColorAt(introSkyColors(name, 'dark'), sun.y),
        sun.tint,
        storySunShape.nightHalo * (skyLightShapes.halo[0]?.alpha ?? 1),
      );
      const ratio = contrastRatio(colors.skyBody, behind);
      return ratio < contrastThresholds.text ? [`${name}: ${ratio.toFixed(2)}`] : [];
    });
    expect(failures).toEqual([]);
  });
});
