/**
 * The illuminated page of the launch (D140), drawn once for a screen: the mockup's level 2
 * (gen/accueil-v2/proto/lancement3.js), on the mockup's iPhone (393 × 852) and its small screen
 * (375 × 667).
 */
import { launchPage } from '@/ui';
import { onUiRuntime } from '@/ui/test-support/ui-runtime';

import { DOT_CENTRES, JEEM_DOT } from '../launch-ink';
import { LAUNCH_MARK } from '../mark-geometry';
import { pageLayout, wetEdgePath } from '../page-geometry';

const tall = pageLayout(393, 852);
const small = pageLayout(375, 667);

describe('the page on a screen', () => {
  it('is the mockup’s size on its iPhone, 0.9 of it on the small screen, between for a narrow one', () => {
    expect(tall.scale).toBe(1);
    expect(tall.isCompact).toBe(false);
    expect(small.scale).toBeCloseTo(0.9, 2);
    expect(small.isCompact).toBe(true);
    const mini = pageLayout(375, 812);
    expect(mini.scale).toBeCloseTo(375 / 393, 3);
    expect(pageLayout(430, 932).scale).toBe(1);
  });

  it('puts the heart of the medallion at the middle, 44.5 % down (45 % on the small screen)', () => {
    expect(tall.centre).toEqual({ x: 393 / 2, y: 852 * 0.445 });
    expect(small.centre).toEqual({ x: 375 / 2, y: 667 * 0.45 });
  });

  it('writes the name 194 points wide, its middle at the heart, 6 points low', () => {
    expect(tall.name.side).toBe(194);
    const unit = tall.name.side / LAUNCH_MARK.viewBox.size;
    const middleX = tall.name.left + (launchPage.name.middle.x - LAUNCH_MARK.viewBox.x) * unit;
    const middleY = tall.name.top + (launchPage.name.middle.y - LAUNCH_MARK.viewBox.y) * unit;
    expect(middleX).toBeCloseTo(tall.centre.x, 6);
    expect(middleY).toBeCloseTo(tall.centre.y + 6, 6);
    expect(small.name.side).toBeCloseTo(194 * small.scale, 6);
  });

  it('lets the drop fall from the jim’s dot, 96 points down (scaled), where the water opens', () => {
    const unit = tall.name.side / LAUNCH_MARK.viewBox.size;
    const dot = DOT_CENTRES[JEEM_DOT]!;
    expect(tall.drop.x).toBeCloseTo(tall.name.left + (dot.x - LAUNCH_MARK.viewBox.x) * unit, 6);
    expect(tall.impact.y - tall.drop.y).toBeCloseTo(96, 6);
    expect(small.impact.y - small.drop.y).toBeCloseTo(96 * small.scale, 6);
  });
});

describe('the medallion (the shamsa of level 2)', () => {
  it('has sixteen gold lobes, thirty-two rays with a gold tip on every other, two ribbons and sixteen beads', () => {
    const { medallion } = tall;
    expect(medallion.rim.match(/Q/g)).toHaveLength(16);
    expect(medallion.rays).toHaveLength(32);
    expect(medallion.rays.filter((ray) => ray.isLong)).toHaveLength(16);
    expect(medallion.rayTips).toHaveLength(16);
    expect(medallion.ribbons).toHaveLength(2);
    expect(medallion.beads).toHaveLength(16);
  });

  it('has the eight-pointed star of the mushaf, twice', () => {
    for (const star of [tall.medallion.starOuter, tall.medallion.starInner]) {
      expect(star.trim().split(' ')).toHaveLength(16);
    }
  });

  it('keeps the name inside the field: the band starts outside the name’s widest point', () => {
    const field = tall.medallion.band.inner;
    const corners = [
      [tall.name.left, tall.centre.y],
      [tall.name.left + tall.name.side, tall.centre.y],
    ] as const;
    for (const [x] of corners) expect(Math.abs(x - tall.centre.x)).toBeLessThan(field);
  });

  it('keeps the rim and its rays on the screen’s width (the gold tips may touch its edge)', () => {
    const outerRim = (launchPage.medallion.rim + launchPage.medallion.lobeOut) * tall.scale;
    expect(tall.centre.x - outerRim).toBeGreaterThan(0);
    const tipReach = (launchPage.medallion.rays + launchPage.medallion.rayTip.out) * small.scale;
    expect(small.centre.x - tipReach).toBeGreaterThan(0);
  });
});

describe('the gold rule of the page', () => {
  it('follows the rounded corners of a tall iPhone, square ones on the small screen', () => {
    expect(tall.frame.outer).toMatchObject({ x: 14, y: 14, width: 393 - 28, height: 852 - 28 });
    expect(tall.frame.outer.corner).toBe(42);
    expect(small.frame.outer.corner).toBe(10);
    expect(tall.frame.inner.x).toBeGreaterThan(tall.frame.outer.x);
  });

  it('has a fleuron at the middle of each side', () => {
    expect(tall.frame.fleurons).toHaveLength(4);
    const xs = tall.frame.fleurons.map((fleuron) => fleuron.x).sort((a, b) => a - b);
    expect(xs[1]).toBeCloseTo(393 / 2, 6);
  });
});

describe('the edge of the water that drinks the page (D139, 3)', () => {
  it('is nothing before the drop lands, a closed irregular edge after', () => {
    expect(wetEdgePath(0, tall.impact, tall.reach)).toBe('');
    const opening = wetEdgePath(0.3, tall.impact, tall.reach);
    expect(opening.startsWith('M')).toBe(true);
    expect(opening.endsWith('Z')).toBe(true);
    expect(opening.match(/C/g)).toHaveLength(launchPage.wetShape.points);
  });

  it('is not a circle: its distance from the impact changes along the edge', () => {
    const numbers = wetEdgePath(0.4, tall.impact, tall.reach)
      .replace(/[MCZ]/g, ' ')
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    const ends: number[] = [];
    for (let i = 0; i + 1 < numbers.length; i += 6) {
      ends.push(Math.hypot(numbers[i]! - tall.impact.x, numbers[i + 1]! - tall.impact.y));
    }
    expect(Math.max(...ends) / Math.min(...ends)).toBeGreaterThan(1.25);
  });

  it('leaves the page around the opening at first, as the mockup at 1.00 s', () => {
    const early = wetEdgePath(0.43, tall.impact, tall.reach)
      .replace(/[MCZ]/g, ' ')
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    const xs = early.filter((_, index) => index % 2 === 0);
    // Narrower than the screen: paper on both sides of the water somewhere along its edge.
    expect(Math.min(...xs)).toBeGreaterThan(-150);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(600);
  });

  it('passes every corner of the screen once fully open', () => {
    const open = wetEdgePath(1, tall.impact, tall.reach)
      .replace(/[MCZ]/g, ' ')
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    const ends: [number, number][] = [];
    for (let i = 0; i + 1 < open.length; i += 6) ends.push([open[i]!, open[i + 1]!]);
    // Every point of the edge is outside the screen.
    for (const [x, y] of ends) {
      expect(x < 0 || x > 393 || y < 0 || y > 852).toBe(true);
    }
  });

  it('is computed the same on the UI runtime of a device (D71)', () => {
    const onUi = onUiRuntime(wetEdgePath);
    for (const front of [0, 0.2, 0.6, 1]) {
      expect(onUi(front, tall.impact, tall.reach)).toBe(
        wetEdgePath(front, tall.impact, tall.reach),
      );
    }
  });
});
