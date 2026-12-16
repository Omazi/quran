import { skyBodiesOf, skyStateAt } from '@/features/garden';

import { HOME_SKY_BODY } from '../config';
import { homeSkyBodyCentre, type HomeSkyLayout } from '../sky-place';

/** The phone of the mockups (393 × 852 points). */
const VIEW = { width: 393, height: 852 };

/** The mockup's header (avant-apres/proto/accueil.html): title to 150, the friend line 172 to 208. */
function layoutOf(overrides: Partial<HomeSkyLayout> = {}): HomeSkyLayout {
  return {
    viewWidth: VIEW.width,
    isRightToLeft: false,
    headerBottom: 208,
    friends: { left: 20, right: 292, top: 172, bottom: 208 },
    ...overrides,
  };
}

/** Whether the disc of radius r around `centre` and the box overlap (with no gap at all). */
function touches(
  centre: { x: number; y: number },
  box: { left: number; right: number; top: number; bottom: number },
  r: number,
): boolean {
  const nearestX = Math.min(Math.max(centre.x, box.left), box.right);
  const nearestY = Math.min(Math.max(centre.y, box.top), box.bottom);
  return Math.hypot(centre.x - nearestX, centre.y - nearestY) < r;
}

describe('the sun and the moon of the home sky, in the sky (audit A à Z, défauts 17 et 18)', () => {
  it('sit at the end of the friend line, on its middle, when the line leaves them room (01-accueil.jpg)', () => {
    const centre = homeSkyBodyCentre(layoutOf());
    expect(centre.x).toBe(VIEW.width - HOME_SKY_BODY.inset);
    expect(centre.y).toBe((172 + 208) / 2);
    expect(touches(centre, layoutOf().friends!, HOME_SKY_BODY.radius + HOME_SKY_BODY.gap)).toBe(
      false,
    );
  });

  it('go under the friend line when it reaches the end of the screen, never on it', () => {
    const friends = { left: 20, right: 360, top: 172, bottom: 208 };
    const centre = homeSkyBodyCentre(layoutOf({ friends }));
    expect(centre.x).toBe(VIEW.width - HOME_SKY_BODY.inset);
    expect(centre.y).toBe(208 + HOME_SKY_BODY.below + HOME_SKY_BODY.radius);
    expect(touches(centre, friends, HOME_SKY_BODY.radius)).toBe(false);
  });

  it('take the left of the sky in Arabic, where the friend line ends (02-accueil-arabe.jpg)', () => {
    const short = homeSkyBodyCentre(
      layoutOf({ isRightToLeft: true, friends: { left: 101, right: 373, top: 172, bottom: 208 } }),
    );
    expect(short).toEqual({ x: HOME_SKY_BODY.inset, y: 190 });
    // The mockup's Arabic line runs nearly across: the sun goes under it.
    const long = homeSkyBodyCentre(
      layoutOf({ isRightToLeft: true, friends: { left: 65, right: 373, top: 172, bottom: 208 } }),
    );
    expect(long).toEqual({
      x: HOME_SKY_BODY.inset,
      y: 208 + HOME_SKY_BODY.below + HOME_SKY_BODY.radius,
    });
  });

  it('stay under the title when there is no friend line (signed out, alone)', () => {
    const centre = homeSkyBodyCentre(layoutOf({ friends: null, headerBottom: 150 }));
    expect(centre).toEqual({
      x: VIEW.width - HOME_SKY_BODY.inset,
      y: 150 + HOME_SKY_BODY.below + HOME_SKY_BODY.radius,
    });
  });

  it('stay under the header, away from the streak pill, when there are no friends to show (D112)', () => {
    // The pill sits at the end of the date row, at the top of the header: the sun's bright disc
    // is wholly under the header's bottom, whatever its height, in both directions.
    for (const isRightToLeft of [false, true]) {
      for (let headerBottom = 120; headerBottom <= 260; headerBottom += 10) {
        const pill = isRightToLeft
          ? { left: 20, right: 140, top: 56, bottom: 92 }
          : { left: 253, right: 373, top: 56, bottom: 92 };
        const centre = homeSkyBodyCentre(layoutOf({ friends: null, headerBottom, isRightToLeft }));
        expect(centre.y - HOME_SKY_BODY.radius).toBeGreaterThanOrEqual(headerBottom);
        expect(touches(centre, pill, HOME_SKY_BODY.radius)).toBe(false);
      }
    }
  });

  it('never touch the title nor the friend line, whatever the line’s length', () => {
    const title = { left: 20, right: 373, top: 70, bottom: 150 };
    for (let right = 120; right <= 373; right += 1) {
      const friends = { left: 20, right, top: 172, bottom: 208 };
      const centre = homeSkyBodyCentre(layoutOf({ friends }));
      expect(touches(centre, friends, HOME_SKY_BODY.radius)).toBe(false);
      expect(touches(centre, title, HOME_SKY_BODY.radius)).toBe(false);
    }
  });

  it('refuses a layout it cannot place in', () => {
    expect(() => homeSkyBodyCentre(layoutOf({ viewWidth: 0 }))).toThrow(RangeError);
  });

  it('are drawn where they are placed: the sun by day, the moon by night (skyBodiesOf)', () => {
    const centre = { x: 334, y: 190 };
    const day = skyBodiesOf(skyStateAt(12.5), VIEW, { centre });
    expect(day.sun?.center).toEqual(centre);
    const night = skyBodiesOf(skyStateAt(22), VIEW, { centre });
    expect(night.moon?.center).toEqual(centre);
    // Without a place, the mockup's arc, as the friend's and memorial skies keep it.
    expect(skyBodiesOf(skyStateAt(12.5), VIEW).sun?.center).not.toEqual(centre);
  });
});

describe('the moon never cut by the ground (D165, maquette « sol-nuit »)', () => {
  // The moon's halo reaches HOME_SKY_BODY.halo points from its centre (the pale blue, `skyLightShapes`
  // moon at 0.32; the sun's own light is narrower): it ends at least `horizonGap` above the horizon.
  it('rises so that its halo ends 12 points above the horizon (the owner’s iPhone: 238 → 209)', () => {
    const layout = layoutOf({ friends: null, headerBottom: 168 });
    const atRest = homeSkyBodyCentre(layout);
    const lifted = homeSkyBodyCentre({ ...layout, horizonY: 267 });
    expect(lifted.x).toBe(atRest.x);
    expect(lifted.y).toBe(267 - HOME_SKY_BODY.halo - HOME_SKY_BODY.horizonGap);
    expect(lifted.y).toBeLessThan(atRest.y);
  });

  it('stays where the layout puts it when the horizon is far enough below', () => {
    const layout = layoutOf({ friends: null, headerBottom: 168 });
    expect(homeSkyBodyCentre({ ...layout, horizonY: 600 })).toEqual(homeSkyBodyCentre(layout));
  });

  it('never climbs onto the words of the header: its disc stays 10 points under them', () => {
    const layout = layoutOf({ friends: null, headerBottom: 190 });
    const centre = homeSkyBodyCentre({ ...layout, horizonY: 221 });
    expect(centre.y).toBe(190 + HOME_SKY_BODY.radius + HOME_SKY_BODY.headerClear);
  });

  it('beside the friend line, it does not move down to go under it', () => {
    const centre = homeSkyBodyCentre({ ...layoutOf(), horizonY: 240 });
    expect(centre.y).toBe((172 + 208) / 2);
  });

  it('counts the larger of the moon’s halo and the low sun’s light', () => {
    const view = { width: 393, height: 852 };
    const centre = { x: 300, y: 200 };
    const { moon } = skyBodiesOf(skyStateAt(22), view, { centre });
    const { sun } = skyBodiesOf(skyStateAt(18.2), view, { centre });
    // The pale halo of the moon (0.1 of its light left) and the sun's own light (0.14 left).
    expect(HOME_SKY_BODY.halo).toBeGreaterThanOrEqual(((moon!.size / 2) * Math.SQRT2 * 0.32) | 0);
    expect(HOME_SKY_BODY.halo).toBeGreaterThanOrEqual(((sun!.size / 2) * Math.SQRT2 * 0.12) | 0);
  });
});
