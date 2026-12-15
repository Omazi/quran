/**
 * D163: the thumbnails of the level gardens, shipped with the app. A friend's card, a badge and
 * « Mes jardins » draw the garden of its level, in its state, at the nearest sampled step.
 */
import { GARDEN_STYLES } from '@/domain/levels';

import config from '../garden-thumbs-config.json';
import { GARDEN_THUMB_ASSETS } from '../garden-thumbs.generated';
import { nearestThumbCount, thumbnailGardenArt } from '../thumbnail-art';

const fs = jest.requireActual<{ existsSync: (path: string) => boolean }>('node:fs');
const path = jest.requireActual<{ join: (...parts: string[]) => string }>('node:path');
const ROOT = path.join(expect.getState().testPath ?? '', '..', '..', '..', '..', '..');

const pad = (count: number) => String(count).padStart(2, '0');

describe('the thumbnails shipped with the app (D163)', () => {
  it('have, for each level 2 to 7, every leaf state of every sampled step, and both waters', () => {
    expect(config.levels).toEqual([2, 3, 4, 5, 6, 7]);
    expect(GARDEN_STYLES).toHaveLength(7);
    for (const level of config.levels) {
      const assets = GARDEN_THUMB_ASSETS[level];
      for (const count of config.counts) {
        for (const leaf of [0, 1, 2, 3]) {
          const name = `h${pad(count)}-f${leaf}`;
          expect([level, name, assets?.base[name] !== undefined]).toEqual([level, name, true]);
          const file = path.join(
            ROOT,
            'assets/images/garden/thumbs',
            `level-${level}`,
            `${name}.webp`,
          );
          expect([file, fs.existsSync(file)]).toEqual([file, true]);
        }
        if (count === 0) continue;
        for (const water of [1, 2]) {
          const name = `h${pad(count)}-w${water}`;
          expect([level, name, assets?.water[name] !== undefined]).toEqual([level, name, true]);
          const file = path.join(
            ROOT,
            'assets/images/garden/thumbs',
            `level-${level}`,
            `${name}.webp`,
          );
          expect([file, fs.existsSync(file)]).toEqual([file, true]);
        }
      }
    }
  });

  it('sample the start and the end of a garden: the bare earth, the first water, the whole', () => {
    expect(config.counts[0]).toBe(0);
    expect(config.counts).toContain(1);
    expect(config.counts.at(-1)).toBe(60);
  });
});

describe('nearestThumbCount', () => {
  it('takes the nearest sampled step, the lower one at equal distance', () => {
    expect(nearestThumbCount(0)).toBe(0);
    expect(nearestThumbCount(1)).toBe(1);
    expect(nearestThumbCount(3)).toBe(2);
    expect(nearestThumbCount(42)).toBe(45);
    expect(nearestThumbCount(53)).toBe(52);
    expect(nearestThumbCount(57)).toBe(60);
    expect(nearestThumbCount(60)).toBe(60);
  });

  it('never gives the bare earth to a garden that has its water', () => {
    for (let count = 1; count <= 60; count += 1)
      expect(nearestThumbCount(count)).toBeGreaterThan(0);
  });
});

describe('thumbnailGardenArt', () => {
  it('draws the state asked with the pictures of the nearest step, its leaves and its water', () => {
    const art = thumbnailGardenArt(3);
    const assets = GARDEN_THUMB_ASSETS[3];
    expect(art?.base('h42-f1')).toBe(assets?.base['h45-f1']);
    expect(art?.water('h42-f2-w1')).toBe(assets?.water['h45-w1']);
    expect(art?.base('h00-f3')).toBe(assets?.base['h00-f3']);
    // Every stage is drawn: the scene never falls back on a placeholder.
    expect(art?.images.base.has('h42-f1')).toBe(true);
    expect(art?.images.water.has('h42-f1-w1')).toBe(true);
  });

  it('has nothing for the first garden, which ships whole', () => {
    expect(thumbnailGardenArt(1)).toBeNull();
  });
});
