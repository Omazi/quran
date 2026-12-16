import { mixHex, skyForAppearance, skyStateAt } from '@/features/garden';
import { colorValuesFor, glassVeilMinimum, scrollEdgeShade } from '@/ui';
import { droughtSkies } from '@/ui/sky-tokens';

import {
  contrastRatio,
  skyBehind,
  sunHaloBehindTitle,
  veilOpacityFor,
  type Ink,
} from '../sky-contrast';
import { chromeOf } from '../use-sky-chrome';
import { bedBehindFoot } from '@/features/garden/garden3d/ground-bed';

const EVERY_MINUTE = Array.from({ length: 24 * 4 }, (_, k) => k / 4);

/** The colour of the glass over the sky: its tint at its opacity. */
const composite = (behind: string, veil: string, alpha: number) => mixHex(behind, veil, alpha);

describe('the words over the sky are readable at every hour (accessibility.md › Vision)', () => {
  for (const device of ['light', 'dark'] as const) {
    it(`on the panel, every quarter of an hour (device ${device})`, () => {
      for (const hour of EVERY_MINUTE) {
        const sky = skyStateAt(hour);
        const chrome = chromeOf(sky, device);
        const colors = colorValuesFor(chrome.appearance);
        for (const behind of skyBehind(skyForAppearance(sky, device)).panel) {
          const surface = composite(behind, colors.glassVeil, chrome.panelVeil);
          for (const role of ['heading', 'muted', 'water', 'actionTint'] as const) {
            expect(contrastRatio(colors[role], surface)).toBeGreaterThanOrEqual(4.5);
          }
        }
      }
    });

    it(`over the grey sky of a drought, the title, the drought's line and the dock (D90, device ${device})`, () => {
      for (const hour of EVERY_MINUTE) {
        const chrome = chromeOf(skyStateAt(hour), device, { isDrought: true });
        const colors = colorValuesFor(chrome.appearance);
        // The grey of the day, going out with the night (D165).
        const hourSky = skyForAppearance(skyStateAt(hour), device);
        const share = 1 - hourSky.night;
        expect(chrome.sky.top).toBe(
          share >= 1
            ? droughtSkies[chrome.appearance].top
            : share <= 0
              ? hourSky.top
              : mixHex(hourSky.top, droughtSkies[chrome.appearance].top, share),
        );
        for (const behind of skyBehind(chrome.sky).header) {
          const veil = chrome.headerVeilTone === 'shade' ? scrollEdgeShade : colors.glassVeil;
          const surface = composite(behind, veil, chrome.headerVeil);
          expect(contrastRatio(colors.heading, surface)).toBeGreaterThanOrEqual(4.5);
          expect(contrastRatio(colors.thirst, surface)).toBeGreaterThanOrEqual(4.5);
        }
        for (const behind of skyBehind(chrome.sky).panel) {
          const surface = composite(behind, colors.glassVeil, chrome.footVeil);
          expect(contrastRatio(colors.heading, surface)).toBeGreaterThanOrEqual(4.5);
        }
      }
    });

    it(`for the date and the title on the sky, every quarter of an hour (device ${device})`, () => {
      for (const hour of EVERY_MINUTE) {
        const sky = skyStateAt(hour);
        const chrome = chromeOf(sky, device);
        const colors = colorValuesFor(chrome.appearance);
        for (const behind of skyBehind(skyForAppearance(sky, device)).header) {
          const veil = chrome.headerVeilTone === 'shade' ? scrollEdgeShade : colors.glassVeil;
          const surface = composite(behind, veil, chrome.headerVeil);
          // The date is written in the title's colour over the sky (use-sky-chrome.ts).
          expect(contrastRatio(colors.heading, surface)).toBeGreaterThanOrEqual(4.5);
          expect(contrastRatio(colors.heading, surface)).toBeGreaterThanOrEqual(3);
        }
      }
    });
  }

  it('keeps the mockup’s glass, no thicker, when the sky allows it (noon, midnight)', () => {
    expect(chromeOf(skyStateAt(12.5), 'light').panelVeil).toBe(glassVeilMinimum.panel.light);
    expect(chromeOf(skyStateAt(0), 'light').panelVeil).toBe(glassVeilMinimum.panel.dark);
    expect(chromeOf(skyStateAt(12.5), 'light').chipVeil).toBe(glassVeilMinimum.chip.light);
  });

  it('keeps the glass’s warm tint behind dark words on a light sky (noon)', () => {
    expect(chromeOf(skyStateAt(12.5), 'light').headerVeilTone).toBe('glass');
  });

  it('lays the mockups’ blue shade behind light words, at least 0.26 (ui-award, D88)', () => {
    for (const [hour, device] of [
      [0, 'light'],
      [12.5, 'dark'],
      [19.4, 'light'],
    ] as const) {
      const chrome = chromeOf(skyStateAt(hour), device);
      expect(chrome.headerVeilTone).toBe('shade');
      expect(chrome.headerVeil).toBeGreaterThanOrEqual(glassVeilMinimum.titleShade.dark);
    }
    expect(chromeOf(skyStateAt(0), 'light').headerVeil).toBe(glassVeilMinimum.titleShade.dark);
  });

  it('takes the night values over a night sky, and in Dark Mode', () => {
    expect(chromeOf(skyStateAt(22.5), 'light').appearance).toBe('dark');
    expect(chromeOf(skyStateAt(13), 'light').appearance).toBe('light');
    expect(chromeOf(skyStateAt(13), 'dark').appearance).toBe('dark');
  });
});

// D106 (couleurs.md; audit 22): a day sky dimmed by Dark Mode ended on a dull grey-violet band;
// it melts into the warm black page instead. The night sky and the light day keep their own foot.
describe('the dark day sky melts into the page', () => {
  it('ends on the dark page when Dark Mode dims a day sky', () => {
    expect(chromeOf(skyStateAt(13), 'dark').pageFoot).toBe(colorValuesFor('dark').canvas);
  });

  it('keeps its own foot by day in light mode, and at night', () => {
    expect(chromeOf(skyStateAt(13), 'light').pageFoot).toBeNull();
    expect(chromeOf(skyStateAt(0), 'dark').pageFoot).toBeNull();
    expect(chromeOf(skyStateAt(0), 'light').pageFoot).toBeNull();
  });

  it('counts the page among what the panel lies on', () => {
    const sky = skyStateAt(13);
    const foot = colorValuesFor('dark').canvas;
    expect(skyBehind(sky, foot).panel).toContain(foot);
    expect(skyBehind(sky).panel).not.toContain(foot);
  });
});

describe('the least opacity of the tint', () => {
  const ink: Ink = { color: '#000000', minimum: 4.5 };

  it('is the least asked when it is already enough', () => {
    expect(veilOpacityFor(['#ffffff'], '#ffffff', [ink], 0.3)).toBe(0.3);
  });

  it('grows until the words read', () => {
    const alpha = veilOpacityFor(['#000000'], '#ffffff', [ink], 0);
    expect(alpha).toBeGreaterThan(0);
    expect(alpha).toBeLessThan(1);
  });

  it('is 1 when even the tint alone is not enough', () => {
    expect(veilOpacityFor(['#000000'], '#000000', [ink], 0)).toBe(1);
  });

  it('refuses an opacity outside 0 to 1', () => {
    expect(() => veilOpacityFor(['#000000'], '#ffffff', [ink], 2)).toThrow(RangeError);
  });
});

describe('the sun’s halo never washes out the date and the title (owner’s brief, 29 November 2026)', () => {
  for (const device of ['light', 'dark'] as const) {
    it(`reads the date and the title over the halo, every quarter of an hour (device ${device})`, () => {
      for (const hour of EVERY_MINUTE) {
        const hourSky = skyStateAt(hour);
        const sky = skyForAppearance(hourSky, device);
        const halo = sunHaloBehindTitle(sky);
        if (halo === null) continue;
        const chrome = chromeOf(hourSky, device);
        const colors = colorValuesFor(chrome.appearance);
        // The veil is of what the chrome says it is made of: the mockups' deep blue shade under
        // light words, the glass's warm tint under dark ones (D88).
        const tint = chrome.headerVeilTone === 'shade' ? scrollEdgeShade : colors.glassVeil;
        const surface = composite(halo, tint, chrome.headerVeil);
        expect(contrastRatio(colors.heading, surface)).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

  it('finds the halo over the title on some hour of the day, and none at night', () => {
    const hours = EVERY_MINUTE.filter((hour) => sunHaloBehindTitle(skyStateAt(hour)) !== null);
    expect(hours.length).toBeGreaterThan(0);
    expect(sunHaloBehindTitle(skyStateAt(0))).toBeNull();
  });
});

describe('the words of the foot over the lake bed (D165)', () => {
  // « Aujourd'hui », its count and the thread lie on the bed, not on the sky: the veil under them
  // is worked out on the bed (its near colour, its light ridges, its shade), at every hour.
  for (const device of ['light', 'dark'] as const) {
    for (const ground of ['bare', 'dry'] as const) {
      it(`reach 4.5:1 on the ${ground} bed, every quarter of an hour (device ${device})`, () => {
        for (const hour of EVERY_MINUTE) {
          const chrome = chromeOf(skyStateAt(hour), device, {
            isDrought: ground === 'dry',
            ground,
          });
          const colors = colorValuesFor(chrome.appearance);
          const behind = bedBehindFoot(ground, chrome.sky);
          expect(behind.length).toBeGreaterThanOrEqual(3);
          for (const colour of behind) {
            const surface = composite(colour, colors.glassVeil, chrome.footVeil);
            expect(contrastRatio(colors.heading, surface)).toBeGreaterThanOrEqual(4.5);
          }
        }
      });
    }
  }

  it('is worked out on the bed, not on the sky alone', () => {
    for (const hour of EVERY_MINUTE) {
      for (const device of ['light', 'dark'] as const) {
        const chrome = chromeOf(skyStateAt(hour), device, { ground: 'bare' });
        const colors = colorValuesFor(chrome.appearance);
        expect(chrome.footVeil).toBe(
          veilOpacityFor(
            bedBehindFoot('bare', chrome.sky),
            colors.glassVeil,
            [{ color: colors.heading, minimum: 4.5 }],
            glassVeilMinimum.foot[chrome.appearance],
          ),
        );
      }
    }
  });

  it('needs no veil on the night bed (the mockup: 6.95:1 without)', () => {
    expect(chromeOf(skyStateAt(21.5), 'light', { ground: 'bare' }).footVeil).toBe(0);
    expect(chromeOf(skyStateAt(21.5), 'light', { ground: 'dry', isDrought: true }).footVeil).toBe(
      0,
    );
  });

  it('leaves the lake as it was', () => {
    for (const hour of EVERY_MINUTE) {
      expect(chromeOf(skyStateAt(hour), 'light', { ground: 'lake' })).toEqual(
        chromeOf(skyStateAt(hour), 'light'),
      );
    }
  });
});
