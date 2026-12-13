import { skyStateAt } from '@/features/garden';
import { chromeOf } from '@/features/home/use-sky-chrome';

import { firstDayShapes } from '@/ui';

import { blendChrome, storyChromeOf } from '../story-sky';
import { FIRST_DAY_HOURS, FIRST_DAY_LOOK } from '../config';

const day = chromeOf(skyStateAt(FIRST_DAY_HOURS.day), 'light');
const dawn = chromeOf(skyStateAt(FIRST_DAY_HOURS.dawn), 'light');
const grey = chromeOf(skyStateAt(FIRST_DAY_HOURS.day), 'light', { isDrought: true });

describe('the sky the first day is told under (D150)', () => {
  it('is the dawn for the bare earth and the morning for the water and time', () => {
    expect(storyChromeOf({ kind: 'dawn' }, 'light', day).sky.top).toBe(dawn.sky.top);
    expect(storyChromeOf({ kind: 'day' }, 'light', dawn).sky).toEqual(day.sky);
    expect(storyChromeOf({ kind: 'sunrise' }, 'light', dawn).sky).toEqual(day.sky);
  });

  it('veils the foot as thick as the earth and the lake need under the instruction (measured)', () => {
    for (const device of ['light', 'dark'] as const) {
      for (const ground of ['earth', 'lake'] as const) {
        for (const sky of [
          { kind: 'dawn' },
          { kind: 'day' },
          { kind: 'drought', share: 1 },
        ] as const) {
          const told = storyChromeOf(sky, device, day, ground);
          expect(told.footVeil).toBeGreaterThanOrEqual(
            firstDayShapes.footVeil[told.appearance][ground],
          );
        }
      }
    }
  });

  it('in Dark Mode, veils the foot in the night’s own blue, and lighter over the lake (D152)', () => {
    // The simulator showed a band almost black under the thread: the neutral dark glass at 0.5.
    const onLake = storyChromeOf({ kind: 'day' }, 'dark', day, 'lake');
    const onEarth = storyChromeOf({ kind: 'dawn' }, 'dark', day, 'earth');
    expect(onLake.footVeilTone).toBe('shade');
    expect(onEarth.footVeilTone).toBe('shade');
    expect(onLake.footVeil).toBeLessThan(onEarth.footVeil);
    // The light appearance keeps its own glass.
    expect(storyChromeOf({ kind: 'day' }, 'light', day, 'lake').footVeilTone ?? 'glass').toBe(
      'glass',
    );
  });

  it('in Dark Mode, drains the drought’s sky into the night instead of a dull grey (D152)', () => {
    const darkDay = chromeOf(skyStateAt(FIRST_DAY_HOURS.day), 'dark');
    const homeGrey = chromeOf(skyStateAt(FIRST_DAY_HOURS.day), 'dark', { isDrought: true });
    const dried = storyChromeOf({ kind: 'drought', share: 1 }, 'dark', darkDay, 'earth');
    const rgb = (hex: string) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
    for (const tone of [dried.sky.top, dried.sky.mid]) {
      const [r = 0, g = 0, b = 0] = rgb(tone);
      // Blue, as the entrance's night: not the home drought's grey-olive.
      expect(b - Math.max(r, g)).toBeGreaterThanOrEqual(FIRST_DAY_LOOK.darkDroughtBlueMargin);
    }
    expect(dried.sky.top).not.toBe(homeGrey.sky.top);
    // Darker than the day it dries from: the sky dims, the garden is not lit as at night.
    const lum = (hex: string) => rgb(hex).reduce((sum, v) => sum + v, 0);
    expect(lum(dried.sky.mid)).toBeLessThan(lum(darkDay.sky.mid));
    expect(dried.sky.sunIntensity).toBe(homeGrey.sky.sunIntensity);
    // The light appearance greys as before.
    expect(storyChromeOf({ kind: 'drought', share: 1 }, 'light', day, 'earth').sky.top).toBe(
      grey.sky.top,
    );
  });

  it('keeps the dawn’s colours but lights the bare earth with the morning (the mockup’s sand)', () => {
    const told = storyChromeOf({ kind: 'dawn' }, 'light', day).sky;
    const dawnSky = skyStateAt(FIRST_DAY_HOURS.dawn);
    const morning = skyStateAt(FIRST_DAY_HOURS.day);
    expect([told.top, told.mid, told.low]).toEqual([dawnSky.top, dawnSky.mid, dawnSky.low]);
    expect(told.sun).toEqual(dawnSky.sun);
    expect(told.sunIntensity).toBe(morning.sunIntensity);
    expect(told.hemiIntensity).toBe(morning.hemiIntensity);
    expect(told.sunDirection).toEqual(morning.sunDirection);
    expect(told.night).toBe(0);
  });

  it('is the real hour once the story is back at day one', () => {
    const now = chromeOf(skyStateAt(22), 'light');
    expect(storyChromeOf({ kind: 'now' }, 'light', now)).toBe(now);
  });

  it('greys with the drought, day by day, keeping the veil the thirst ink needs', () => {
    expect(storyChromeOf({ kind: 'drought', share: 0 }, 'light', day).sky.top).toBe(day.sky.top);
    const dried = storyChromeOf({ kind: 'drought', share: 1 }, 'light', day);
    expect(dried.sky.top).toBe(grey.sky.top);
    expect(dried.headerVeil).toBeGreaterThanOrEqual(grey.headerVeil);
    const half = storyChromeOf({ kind: 'drought', share: 0.5 }, 'light', day);
    expect(half.sky.top).not.toBe(day.sky.top);
    expect(half.sky.top).not.toBe(grey.sky.top);
  });

  it('blends two skies, never thinner veils than either', () => {
    expect(blendChrome(dawn, day, 0)).toEqual(dawn);
    expect(blendChrome(dawn, day, 1)).toEqual(day);
    const mid = blendChrome(dawn, day, 0.5);
    expect(mid.headerVeil).toBe(Math.max(dawn.headerVeil, day.headerVeil));
    expect(mid.footVeil).toBe(Math.max(dawn.footVeil, day.footVeil));
    expect(mid.sky.sun.y).toBeCloseTo((dawn.sky.sun.y + day.sky.sun.y) / 2);
  });
});

describe('the curves of the story (D150)', () => {
  it('solves the app’s ease-out as a browser does: from 0 to 1, fast at first', () => {
    const { cubicBezier } = jest.requireActual<typeof import('../easing')>('../easing');
    const out = cubicBezier([0.23, 1, 0.32, 1]);
    expect(out(0)).toBe(0);
    expect(out(1)).toBe(1);
    expect(out(0.5)).toBeGreaterThan(0.9);
    const linear = cubicBezier([0, 0, 1, 1]);
    expect(linear(0.3)).toBeCloseTo(0.3, 3);
  });
});
