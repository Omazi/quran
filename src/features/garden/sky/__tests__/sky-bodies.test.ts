import { loweredSunY, skyBodiesOf, SKY_BODIES } from '../sky-bodies';
import { skyStateAt } from '../sky-state';

const VIEW = { width: 390, height: 844 };

describe('skyBodiesOf: the sun and the moon follow the hour (maquette-wow, js/sky.js)', () => {
  it('shows the sun disc and its halo by day, high in the sky, and no moon', () => {
    const bodies = skyBodiesOf(skyStateAt(13), VIEW);
    expect(bodies.sun).not.toBeNull();
    expect(bodies.moon).toBeNull();
    // Shot 01, 13:00: the disc is in the top fifth of the screen, right of the middle.
    expect(bodies.sun?.center.y).toBeLessThan(VIEW.height * 0.2);
    expect(bodies.sun?.center.x).toBeGreaterThan(VIEW.width / 2);
    expect(bodies.sun?.opacity).toBeGreaterThan(0.9);
  });

  it('hides the sun at night and shows the crescent', () => {
    const bodies = skyBodiesOf(skyStateAt(22), VIEW);
    expect(bodies.sun).toBeNull();
    expect(bodies.moon).not.toBeNull();
    expect(bodies.moon?.shadow).toBe(skyStateAt(22).top);
  });

  it('places the bodies in points from the sky’s shares of the screen', () => {
    const sky = skyStateAt(10);
    const sun = skyBodiesOf(sky, VIEW).sun;
    expect(sun?.center.x).toBeCloseTo(sky.sun.x * VIEW.width, 5);
    expect(sun?.center.y).toBeCloseTo(sky.sun.y * VIEW.height, 5);
    expect(sun?.size).toBe(SKY_BODIES.sun.size);
  });

  it('dims the sun as the night comes, as the 3D sky did', () => {
    const sky = skyStateAt(18.6);
    const sun = skyBodiesOf(sky, VIEW).sun;
    expect(sun?.opacity).toBeCloseTo(sky.sun.on * (1 - sky.night * 0.8), 5);
    expect(sun?.tint).toBe(sky.sunTint);
  });

  it('keeps nothing that would not show (under a 1/300 opacity)', () => {
    // 4:00: the sun is not up yet; just before 19:30 the moon is not up yet.
    expect(skyBodiesOf(skyStateAt(4), VIEW).sun).toBeNull();
    expect(skyBodiesOf(skyStateAt(13), VIEW).moon).toBeNull();
  });
});

describe('the home sun kept out of the title (rapport ui-complet 4.1 to 4.11)', () => {
  const APEX = 260;

  it('never climbs above the line it is given, at any hour of the day', () => {
    for (let hour = 6; hour <= 19; hour += 0.25) {
      const sun = skyBodiesOf(skyStateAt(hour), VIEW, { sunApex: APEX }).sun;
      if (sun !== null) expect(sun.center.y).toBeGreaterThanOrEqual(APEX - 1e-6);
    }
  });

  it('reaches that line at noon, and rises and sets on the same horizon', () => {
    const noon = skyStateAt(12.5);
    expect(loweredSunY(noon.sun.y, VIEW.height, APEX)).toBeCloseTo(APEX, 0);
    const dawn = skyStateAt(6);
    expect(loweredSunY(dawn.sun.y, VIEW.height, APEX)).toBeCloseTo(dawn.sun.y * VIEW.height, 5);
  });

  it('keeps the arc smooth: the sun goes up all morning and down all afternoon', () => {
    let last = Infinity;
    for (let hour = 6; hour <= 12.5; hour += 0.5) {
      const y = loweredSunY(skyStateAt(hour).sun.y, VIEW.height, APEX);
      expect(y).toBeLessThanOrEqual(last + 1e-6);
      last = y;
    }
  });

  it('changes nothing without a line', () => {
    const sky = skyStateAt(13);
    expect(skyBodiesOf(sky, VIEW).sun?.center.y).toBeCloseTo(sky.sun.y * VIEW.height, 5);
  });
});
