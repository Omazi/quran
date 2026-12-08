import { quranStructure } from '@/data/quran';
import { GARDEN_CATALOG } from '@/domain/garden';

import { gardenStage } from '../../garden-picture';
import { growingTarget } from '../../growth-motion';
import { DEFAULT_ORBIT } from '../../garden3d/camera-rig';
import { GARDEN_3D } from '../../garden3d/config';
import { islandScreenBox } from '../../garden3d/stage-frame';
import {
  focusHizbOf,
  glowHizbsOf,
  PORTRAIT_ASPECT_RATIO,
  portraitFrameFor,
  portraitRequest,
  portraitScene,
} from '../portrait-state';

const hizbOf = (id: string) => GARDEN_CATALOG.find((element) => element.id === id)?.hizb;
/** The element of a hizb: hizb 19 to 24 are the week of the mockup (olive tree to springs). */
const idOf = (hizb: number) => GARDEN_CATALOG[hizb - 1]?.id ?? '';
const pagesOf = (hizb: number) => {
  const range = quranStructure.hizbPageRanges()[hizb - 1];
  if (range === undefined) throw new Error(`no hizb ${hizb}`);
  return range.lastPage - range.firstPage + 1;
};

describe('the garden of an evening (hizbDone, pagesInHizb)', () => {
  it('shows every element of the finished hizb, in full health, its water running', () => {
    const scene = portraitScene(24, 0);
    expect(scene.stage).toEqual({ count: 24, water: 2, foliage: 0 });
    expect(gardenStage(scene.state)).toEqual(scene.stage);
    expect(scene.growth).toBeNull();
  });

  it('0 hizb and 0 page is the bare earth, without water', () => {
    expect(portraitScene(0, 0).stage).toEqual({ count: 0, water: 0, foliage: 0 });
    expect(portraitScene(0, 0).growth).toBeNull();
  });

  it('the pages of the hizb in progress grow its element, as the home grows it', () => {
    const pages = pagesOf(21);
    const scene = portraitScene(20, 5);
    expect(scene.stage.count).toBe(20);
    expect(scene.growth).toEqual({ hizb: 21, growth: 5 / pages });
    // The fallback picture draws the same growing element (`GardenScene`'s sprite).
    expect(growingTarget(scene.state)).toMatchObject({ hizb: 21, growth: 5 / pages });
  });

  it('the complete garden has no hizb in progress', () => {
    expect(portraitScene(60, 0).stage.count).toBe(60);
    expect(() => portraitScene(60, 1)).toThrow(RangeError);
  });

  it('refuses what cannot be an evening: a hizb out of 0 to 60, pages out of the hizb', () => {
    expect(() => portraitScene(-1, 0)).toThrow(RangeError);
    expect(() => portraitScene(61, 0)).toThrow(RangeError);
    expect(() => portraitScene(2.5, 0)).toThrow(RangeError);
    expect(() => portraitScene(3, -1)).toThrow(RangeError);
    expect(() => portraitScene(3, 0.5)).toThrow(RangeError);
    // A whole hizb read is one more hizb done, not pages of the next.
    expect(() => portraitScene(3, pagesOf(4))).toThrow(RangeError);
  });
});

describe('the gold glow is asked for the right elements', () => {
  it('names the hizb of each element of the catalogue, in order, each once', () => {
    expect(glowHizbsOf(['springs', 'fountain', 'fountain', idOf(21)], 24)).toEqual([20, 21, 24]);
    expect(hizbOf('fountain')).toBe(20);
  });

  it('only an element that is in the garden that evening glows', () => {
    // Monday evening: the fountain (hizb 20) has not come yet.
    expect(glowHizbsOf(['fountain', idOf(19)], 19)).toEqual([19]);
    expect(glowHizbsOf([], 24)).toEqual([]);
  });

  it('refuses an id the catalogue does not have', () => {
    expect(() => glowHizbsOf(['tree-99'], 60)).toThrow(RangeError);
    expect(() => focusHizbOf('palace', 60)).toThrow(RangeError);
  });

  it('the element lit by a touch is the one named, if it is there', () => {
    expect(focusHizbOf('fountain', 24)).toBe(hizbOf('fountain'));
    expect(focusHizbOf('fountain', 19)).toBeNull();
    expect(focusHizbOf(null, 24)).toBeNull();
  });
});

describe('one request per image', () => {
  const base = { hizbDone: 24, pagesInHizb: 0, hour: 10.5, glow: [], focus: null };

  it('two requests for the same image have the same key, whatever the order of the glow', () => {
    const a = portraitRequest({ ...base, glow: ['fountain', 'springs'] });
    const b = portraitRequest({ ...base, glow: ['springs', 'fountain'] });
    expect(a.key).toBe(b.key);
  });

  it('a change of evening, page, hour, glow or focus is a new image', () => {
    const keys = new Set(
      [
        base,
        { ...base, hizbDone: 23 },
        { ...base, pagesInHizb: 3 },
        { ...base, hour: 21.5 },
        { ...base, glow: ['fountain'] },
        { ...base, focus: 'fountain' },
      ].map((request) => portraitRequest(request).key),
    );
    expect(keys.size).toBe(6);
  });

  it('a touched element glows alone, and the rest of the garden is dimmed', () => {
    const request = portraitRequest({ ...base, glow: ['springs', idOf(21)], focus: 'fountain' });
    expect(request.focus).toBe(hizbOf('fountain'));
    expect(request.glow).toEqual([hizbOf('fountain')]);
  });

  it('the hour must be an hour of the day', () => {
    expect(() => portraitRequest({ ...base, hour: 24 })).toThrow(RangeError);
    expect(() => portraitRequest({ ...base, hour: Number.NaN })).toThrow(RangeError);
  });
});

describe('the frame of the portrait', () => {
  it('holds the whole island, 16 points from its sides: about 90 % of a phone’s width', () => {
    for (const width of [320, 375, 393, 430]) {
      const view = { width, height: width / PORTRAIT_ASPECT_RATIO };
      const box = islandScreenBox(DEFAULT_ORBIT, portraitFrameFor(view), view);
      expect(box.left).toBeCloseTo(GARDEN_3D.island.margin, 0);
      expect(box.right).toBeCloseTo(width - GARDEN_3D.island.margin, 0);
      expect((box.right - box.left) / width).toBeGreaterThan(0.89);
      // The island's box (its tallest things included) has no more air above and below than the
      // margin, give or take a few points: the screen lays out the garden it sees.
      expect(box.top).toBeGreaterThanOrEqual(GARDEN_3D.island.margin - 1);
      expect(box.top).toBeLessThan(GARDEN_3D.island.margin + 4);
      expect(view.height - box.bottom).toBeLessThan(GARDEN_3D.island.margin + 4);
    }
  });

  it('a shorter view than its proportions keeps the whole island, smaller', () => {
    const view = { width: 393, height: 200 };
    const box = islandScreenBox(DEFAULT_ORBIT, portraitFrameFor(view), view);
    expect(box.top).toBeGreaterThanOrEqual(GARDEN_3D.island.margin - 0.5);
    expect(box.bottom).toBeLessThanOrEqual(200 - GARDEN_3D.island.margin + 0.5);
  });
});
