/**
 * The garden pictures of the first launch at the size it shows them (D66).
 */
import { GARDEN_PICTURE_PIXELS } from '@/features/garden';

import {
  INTRO_PICTURE_BYTES,
  INTRO_PICTURE_PIXELS,
  introBase,
  introDrought,
  introRise,
  introWater,
  notePictureMounted,
  picturesMounted,
} from '../intro-pictures';
import { PREVIEW_STAGES } from '../preview-stage';
import { gardenToCome } from '../gardens-to-come';
import { FRIENDS } from '../stage/friends-demo';

// The project compiles without Node's type definitions: the functions needed are typed here.
const { readFileSync, readdirSync } = jest.requireActual<{
  readFileSync: (path: string) => Uint8Array;
  readdirSync: (path: string) => string[];
}>('node:fs');
const { resolve } = jest.requireActual<{ resolve: (...segments: string[]) => string }>('node:path');
const FOLDER = resolve(
  expect.getState().testPath ?? '',
  '../../../../../assets/images/onboarding/garden',
);

/** The canvas of a WebP file with alpha (its VP8X header). */
function canvasOf(file: string): { width: number; height: number } {
  const bytes = readFileSync(resolve(FOLDER, file));
  expect(String.fromCharCode(...bytes.subarray(12, 16))).toBe('VP8X');
  const u24 = (at: number) =>
    (bytes[at] ?? 0) + ((bytes[at + 1] ?? 0) << 8) + ((bytes[at + 2] ?? 0) << 16);
  return { width: 1 + u24(24), height: 1 + u24(27) };
}

describe('the introduction’s own pictures', () => {
  it('are two pixels per point of a garden 414 points wide, in the proportions of the set', () => {
    expect(INTRO_PICTURE_PIXELS).toEqual({ width: 828, height: 577 });
    const ratio = INTRO_PICTURE_PIXELS.width / INTRO_PICTURE_PIXELS.height;
    const set = GARDEN_PICTURE_PIXELS.width / GARDEN_PICTURE_PIXELS.height;
    // Drawn into the same box (`fill`): a stretch of less than a pixel across the garden.
    expect(Math.abs(ratio / set - 1)).toBeLessThan(0.001);
  });

  it('decode to half of a full-size picture: 1.9 MB instead of 3.8', () => {
    expect(INTRO_PICTURE_BYTES / 1e6).toBeCloseTo(1.91, 2);
    expect(
      INTRO_PICTURE_BYTES / (GARDEN_PICTURE_PIXELS.width * GARDEN_PICTURE_PIXELS.height * 4),
    ).toBeLessThan(0.51);
  });

  it('are all of that size, every file written by the tool', () => {
    const files = readdirSync(FOLDER).filter((name) => name.endsWith('.webp'));
    expect(files).toHaveLength(31);
    for (const file of files) expect(canvasOf(file)).toEqual(INTRO_PICTURE_PIXELS);
  });

  it('cover every picture the introduction shows', () => {
    const story = ['h00-f0', 'h08-f0', 'h20-f0', 'h30-f0', 'h40-f0', 'h60-f0'];
    for (const name of story) expect(introBase(name)).toBeDefined();
    for (const name of story.slice(1)) {
      expect(introWater(`${name}-w1`)).toBeDefined();
      expect(introWater(`${name}-w2`)).toBeDefined();
    }
    for (const hizb of [8, 20, 30, 40, 60]) expect(introRise(hizb)).toBeDefined();
    for (const page of ['d3', 'd6', 'd10', 'd14'] as const)
      expect(introDrought(page)).toBeDefined();
    // The garden of the chosen goal (garden-stage.tsx, `previewPictures`).
    for (const stage of PREVIEW_STAGES) {
      const base = `h${String(stage).padStart(2, '0')}-f0`;
      expect(introBase(base)).toBeDefined();
      if (stage > 0) expect(introWater(`${base}-w2`)).toBeDefined();
    }
    // The two gardens of the loved ones' page (D81): yours from this set, the friend's a garden
    // to come (gardens-to-come.ts); and the garden in their name of « Lire pour un défunt ».
    const [you, friend] = FRIENDS;
    expect(introBase(you.base)).toBeDefined();
    expect(introWater(you.water)).toBeDefined();
    expect(gardenToCome(friend.level)).toBeDefined();
    expect(introBase('h20-f0')).toBeDefined();
    expect(introWater('h20-f0-w2')).toBeDefined();
  });
});

describe('the count of the pictures mounted, for the session journal', () => {
  it('counts a picture once, however many views show it, until the last one lets it go', () => {
    const before = picturesMounted().count;
    const a = introBase('h60-f0') ?? -1;
    const b = introBase('h00-f0') ?? -2;
    const first = notePictureMounted(a);
    const second = notePictureMounted(a);
    const third = notePictureMounted(b);
    expect(picturesMounted().count).toBe(before + 2);
    first();
    first(); // a release called twice counts once
    expect(picturesMounted().count).toBe(before + 2);
    second();
    third();
    expect(picturesMounted()).toEqual({
      count: before,
      megabytes: Math.round((before * INTRO_PICTURE_BYTES) / 1e6),
    });
  });
});
