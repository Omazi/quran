/** Where the entrance's pieces stand (D149): the mockup's proportions, landing on any garden. */
import { createElement } from 'react';

import { basinAt, dropAt, entranceLayout, horizonAt } from '../entrance-layout';
import type { LaunchLanding } from '../launch-session';

const landing = (over: Partial<LaunchLanding> = {}): LaunchLanding => ({
  picture: () => createElement('View'),
  pictureRect: { x: -80, y: 250, width: 560, height: 390 },
  basin: { x: 200, y: 430 },
  canals: [
    { x: 100, y: 380 },
    { x: 300, y: 380 },
  ],
  horizonY: 226,
  sky: { top: '#000000', mid: '#000000', low: '#000000', bottom: '#000000' },
  ground: { far: '#000000', near: '#000000', isWater: true },
  night: 0,
  ...over,
});

describe('the layout of the entrance', () => {
  it('puts the name where the mockup does, on its own screen', () => {
    const layout = entranceLayout(402, 874, null);
    expect(layout.name.width).toBeCloseTo(176, 5);
    expect(layout.name.x + layout.name.width / 2).toBeCloseTo(201, 5);
    expect(layout.name.y + layout.name.height / 2).toBeCloseTo(372, 5);
    // The mockup's jim: 201 + (760 − 486) × 176 / 856, 372 + (820 − 482) × 176 / 856.
    expect(layout.jim.x).toBeCloseTo(201 + (274 * 176) / 856, 3);
    expect(layout.jim.y).toBeCloseTo(372 + (338 * 176) / 856, 3);
  });

  it('comes down exactly onto the garden at rest that the screen gave', () => {
    const layout = entranceLayout(393, 852, landing());
    expect(layout.centre).toEqual({ x: 200, y: 445 });
    expect(basinAt(layout, 1, 1)).toEqual({ x: 200, y: 430 });
    expect(horizonAt(layout, 1)).toBe(226);
    expect(layout.canals).toHaveLength(2);
  });

  it('starts the descent small and lower, the horizon high', () => {
    const layout = entranceLayout(402, 874, landing());
    const start = basinAt(layout, 0.26, 0);
    expect(start.y).toBeCloseTo(445 + 16 + (430 - 445) * 0.26, 5);
    expect(horizonAt(layout, 0)).toBeCloseTo(46, 5);
  });

  it('lets the drop go from the jim and lands it on the basin', () => {
    const layout = entranceLayout(402, 874, landing());
    expect(dropAt(layout, 0, 0.5, 0.5)).toEqual(layout.jim);
    expect(dropAt(layout, 1, 1, 1)).toEqual({ x: 200, y: 430 });
  });

  it('lands on the middle of the screen when no screen said where its garden rests', () => {
    const layout = entranceLayout(402, 874, null);
    expect(layout.picture).toBeNull();
    expect(layout.basin).toEqual({ x: 201, y: 454 });
    expect(layout.canals).toEqual([]);
  });

  it('refuses a window with no size', () => {
    expect(() => entranceLayout(0, 800, null)).toThrow(RangeError);
  });
});
