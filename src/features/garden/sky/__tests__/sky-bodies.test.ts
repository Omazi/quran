import { skyBodiesOf, SKY_BODIES } from '../sky-bodies';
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
