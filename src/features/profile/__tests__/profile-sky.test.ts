import { mixHex, skyBodiesOf, skyStateAt } from '@/features/garden';
import { HOME_SKY_BODY } from '@/features/home/config';
import { contrastRatio, moonLightOver, sunLightOver } from '@/features/home/sky-contrast';
import type { ScreenBox } from '@/features/home/sky-place';
import { chromeOf } from '@/features/home/use-sky-chrome';
import {
  colorValuesFor,
  layout as uiLayout,
  scrollEdgeShade,
  scrollEdgeVeilSolid,
  skyFadeLength,
  spacing,
} from '@/ui';

import { PROFILE_PULL_ROOM_STEPS } from '../config';
import { profileHeadVeil, profileSkyBodyCentre, type ProfileHeadLayout } from '../profile-sky';

/**
 * D137. The head of the profile on the simulator's phone (402 points wide, 62 of status bar): the
 * sky's box starts above the head, by the status bar and the pull room, and ends at its foot.
 */
const WIDTH = 402;
const SKY_TOP = -(62 + spacing.xxl * PROFILE_PULL_ROOM_STEPS);
/** The portrait's box under the words: the whole width, 0.934 of it high, risen by 58. */
const PORTRAIT_BELOW_WORDS = WIDTH * 0.934 - 58;

function head(name: ScreenBox, level: ScreenBox | null, isRightToLeft = false): ProfileHeadLayout {
  const wordsBottom = (level ?? name).bottom;
  return {
    viewWidth: WIDTH,
    isRightToLeft,
    skyTop: SKY_TOP,
    skyHeight: wordsBottom + PORTRAIT_BELOW_WORDS - SKY_TOP,
    name,
    level,
  };
}

/** The mirror of a box across the screen, for the Arabic head. */
const mirror = (box: ScreenBox): ScreenBox => ({
  ...box,
  left: WIDTH - box.right,
  right: WIDTH - box.left,
});

/** The heads measured on the export and in the mockups, then the hardest ones. */
const HEADS: Record<string, ProfileHeadLayout> = {
  // « Omar », « Niveau 1  Cour à fontaine » (ecran-profil-fr-*.png: name 42 to 82, level 86 to 106).
  french: head(
    { left: 20, right: 104, top: 42, bottom: 82 },
    { left: 20, right: 217, top: 86, bottom: 106 },
  ),
  arabic: head(
    mirror({ left: 20, right: 104, top: 42, bottom: 82 }),
    mirror({ left: 20, right: 202, top: 92, bottom: 112 }),
    true,
  ),
  // No level yet: the name alone.
  nameOnly: head({ left: 20, right: 104, top: 42, bottom: 82 }, null),
  // A long name on two lines at a large text size, its level line ending just short of the disc.
  longBeside: head(
    { left: 20, right: 326, top: 42, bottom: 150 },
    { left: 20, right: 312, top: 154, bottom: 208 },
  ),
  // The same, the level line running to the margin of the words: the light goes under it.
  longUnder: head(
    { left: 20, right: 326, top: 42, bottom: 150 },
    { left: 20, right: 326, top: 154, bottom: 208 },
  ),
  longUnderArabic: head(
    mirror({ left: 20, right: 326, top: 42, bottom: 150 }),
    mirror({ left: 20, right: 326, top: 154, bottom: 208 }),
    true,
  ),
};

/** The round settings button: 44 points, `spacing.sm` under the head's top, at its trailing end. */
function settingsButton(isRightToLeft: boolean): ScreenBox {
  const side = 44;
  const box = {
    left: WIDTH - uiLayout.screenMargin - side,
    right: WIDTH - uiLayout.screenMargin,
    top: spacing.sm,
    bottom: spacing.sm + side,
  };
  return isRightToLeft ? mirror(box) : box;
}

function distanceTo(centre: { x: number; y: number }, box: ScreenBox): number {
  const x = Math.min(Math.max(centre.x, box.left), box.right);
  const y = Math.min(Math.max(centre.y, box.top), box.bottom);
  return Math.hypot(centre.x - x, centre.y - y);
}

describe('the sun and the moon of the profile have the place of the home’s rule (D137)', () => {
  it('stand at the trailing end, beside the level line, as the mockup draws the crescent', () => {
    const { french } = HEADS;
    const centre = profileSkyBodyCentre(french!);
    expect(centre).toEqual({ x: WIDTH - HOME_SKY_BODY.inset, y: (86 + 106) / 2 });
  });

  it('take the left of the sky in Arabic, as the Arabic mockup does', () => {
    const centre = profileSkyBodyCentre(HEADS.arabic!);
    expect(centre).toEqual({ x: HOME_SKY_BODY.inset, y: (92 + 112) / 2 });
  });

  it('go under the level line when it reaches the end of the words', () => {
    expect(profileSkyBodyCentre(HEADS.longUnder!)).toEqual({
      x: WIDTH - HOME_SKY_BODY.inset,
      y: 208 + HOME_SKY_BODY.below + HOME_SKY_BODY.radius,
    });
    expect(profileSkyBodyCentre(HEADS.longUnderArabic!).x).toBe(HOME_SKY_BODY.inset);
  });

  it('go under the name when there is no level', () => {
    expect(profileSkyBodyCentre(HEADS.nameOnly!)).toEqual({
      x: WIDTH - HOME_SKY_BODY.inset,
      y: 82 + HOME_SKY_BODY.below + HOME_SKY_BODY.radius,
    });
  });

  it('never lay the bright disc on the name, the level line or the settings button', () => {
    // Every length of name and level line, on one or two lines, both ways (Dynamic Type).
    for (const isRightToLeft of [false, true]) {
      for (const nameBottom of [82, 116, 150]) {
        for (const lineHeight of [20, 27, 54]) {
          for (let end = 60; end <= WIDTH - uiLayout.screenMargin - 56; end += 2) {
            for (const nameEnd of [60, end, WIDTH - uiLayout.screenMargin - 56]) {
              const name = { left: 20, right: nameEnd, top: 42, bottom: nameBottom };
              const level = {
                left: 20,
                right: end,
                top: nameBottom + 4,
                bottom: nameBottom + 4 + lineHeight,
              };
              const box = (b: ScreenBox) => (isRightToLeft ? mirror(b) : b);
              const layout = head(box(name), box(level), isRightToLeft);
              const centre = profileSkyBodyCentre(layout);
              const clear = HOME_SKY_BODY.radius + HOME_SKY_BODY.gap;
              expect(distanceTo(centre, layout.name)).toBeGreaterThanOrEqual(clear);
              expect(distanceTo(centre, layout.level!)).toBeGreaterThanOrEqual(clear);
              expect(distanceTo(centre, settingsButton(isRightToLeft))).toBeGreaterThanOrEqual(
                HOME_SKY_BODY.radius,
              );
            }
          }
        }
      }
    }
  });

  it('refuses a head it cannot place in', () => {
    expect(() => profileSkyBodyCentre({ ...HEADS.french!, viewWidth: 0 })).toThrow(RangeError);
  });
});

const EVERY_QUARTER = Array.from({ length: 24 * 4 }, (_, k) => k / 4);

/** The profile's sky at `y` points of the head, as `SkyGradient` draws it (0, 46, 82, 100 %). */
function skyAt(
  stops: { top: string; mid: string; low: string; bottom: string; fadeInto: string | null },
  layout: ProfileHeadLayout,
  y: number,
): string {
  const share = (y - layout.skyTop) / layout.skyHeight;
  const points: [number, string][] = [
    [0, stops.top],
    [0.46, stops.mid],
    [0.82, stops.low],
    [1, stops.bottom],
  ];
  let colour = stops.bottom;
  for (let k = 1; k < points.length; k += 1) {
    const [from, a] = points[k - 1]!;
    const [to, b] = points[k]!;
    if (share <= to) {
      colour = mixHex(a, b, Math.max(0, (share - from) / (to - from)));
      break;
    }
  }
  const fadeStart = layout.skyTop + layout.skyHeight - skyFadeLength;
  if (stops.fadeInto !== null && y > fadeStart) {
    colour = mixHex(colour, stops.fadeInto, (y - fadeStart) / skyFadeLength);
  }
  return colour;
}

describe('the name and the level read on the profile’s sky at every hour (D137, accessibility.md › Vision)', () => {
  for (const device of ['light', 'dark'] as const) {
    for (const [which, layout] of Object.entries(HEADS)) {
      it(`every quarter of an hour, the ${which} head (device ${device})`, () => {
        const page = colorValuesFor(device).canvas;
        for (const hour of EVERY_QUARTER) {
          const chrome = chromeOf(skyStateAt(hour), device);
          const colors = colorValuesFor(chrome.appearance);
          const isDark = chrome.appearance === 'dark';
          // What `ProfileHero` gives its `SkyGradient`.
          const stops = {
            top: chrome.sky.top,
            mid: chrome.sky.mid,
            low: chrome.sky.low,
            bottom: isDark ? chrome.sky.low : page,
            fadeInto: isDark ? page : null,
          };
          const centre = profileSkyBodyCentre(layout);
          const veil = profileHeadVeil(chrome, page, layout, centre);
          const tint = veil.tone === 'shade' ? scrollEdgeShade : colors.glassVeil;
          expect(veil.tone).toBe(isDark ? 'shade' : 'glass');
          // The words lie under the veil's full part, not in its fade.
          expect(veil.top).toBe(layout.skyTop);
          expect(veil.top + veil.height * scrollEdgeVeilSolid).toBeGreaterThanOrEqual(
            (layout.level ?? layout.name).bottom,
          );
          const { sun, moon } = skyBodiesOf(chrome.sky, { width: WIDTH, height: 874 }, { centre });
          const lines: { box: ScreenBox; ink: string; minimum: number }[] = [
            // The name, in the large title: 3:1.
            { box: layout.name, ink: colors.heading, minimum: 3 },
          ];
          if (layout.level !== null) {
            // « Niveau 1 » (ink) and the garden's name (ink2), 15 points: 4.5:1.
            lines.push({ box: layout.level, ink: colors.ink, minimum: 4.5 });
            lines.push({ box: layout.level, ink: colors.ink2, minimum: 4.5 });
          }
          for (const { box, ink, minimum } of lines) {
            // Every row of the words, then the light of the sun or the moon at their nearest point.
            const behind: string[] = [];
            for (let y = box.top; y <= box.bottom; y += 1) behind.push(skyAt(stops, layout, y));
            const nearestY = Math.min(Math.max(centre.y, box.top), box.bottom);
            const base = skyAt(stops, layout, nearestY);
            const distance = distanceTo(centre, box);
            const sunLit = sun === null ? null : sunLightOver(base, sun, distance);
            const moonLit = moon === null ? null : moonLightOver(base, moon, distance);
            if (sunLit !== null) behind.push(sunLit);
            if (moonLit !== null) behind.push(moonLit);
            for (const colour of behind) {
              const ratio = contrastRatio(ink, mixHex(colour, tint, veil.opacity));
              if (ratio < minimum) {
                throw new Error(
                  `${which}, ${device}, ${hour} h: ${ink} on ${colour} under ${veil.opacity} reads ${ratio.toFixed(2)}:1`,
                );
              }
            }
          }
        }
      });
    }
  }

  it('keeps the mockups’ thin shade at night and no veil on the light day, where the sky allows it', () => {
    const page = colorValuesFor('light').canvas;
    const french = HEADS.french!;
    const night = chromeOf(skyStateAt(0), 'light');
    expect(profileHeadVeil(night, page, french, profileSkyBodyCentre(french)).opacity).toBe(0.26);
    const noon = chromeOf(skyStateAt(12.5), 'light');
    expect(profileHeadVeil(noon, page, french, profileSkyBodyCentre(french)).opacity).toBeLessThan(
      0.2,
    );
  });

  it('thickens over the day sky that Dark Mode dims (the simulator’s 10 h)', () => {
    const page = colorValuesFor('dark').canvas;
    const french = HEADS.french!;
    const chrome = chromeOf(skyStateAt(10), 'dark');
    const colors = colorValuesFor('dark');
    // Without a veil, the garden's name read 2.2:1 there (measured on the simulator's picture).
    expect(contrastRatio(colors.ink2, chrome.sky.mid)).toBeLessThan(4.5);
    expect(
      profileHeadVeil(chrome, page, french, profileSkyBodyCentre(french)).opacity,
    ).toBeGreaterThan(0.26);
  });
});
