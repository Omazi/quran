/**
 * The entrance « On descend dans le jardin » (D149) against its validated mockup
 * (gen/entree-v3/jardin/proto/scene.js, `launchState(t, theme, 'full')`): the same curves, written
 * again here from the mockup's own expressions, so that the timeline cannot drift from them.
 */
import {
  CHECK_INSTANTS_MS,
  NEVER,
  entranceFrame,
  entranceMoments,
  entranceStep,
} from '../entrance-timeline';

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const easeOut3 = (x: number) => 1 - (1 - x) ** 3;
const easeOut5 = (x: number) => 1 - (1 - x) ** 5;
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const easeIn2 = (x: number) => x * x;
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** The mockup's state at `t`, in its own terms (shares instead of its 402 × 874 points). */
function mockup(t: number) {
  const k = easeOut3(seg(t, 300, 1260));
  const nameIn = seg(t, 70, 380);
  const nameOut = seg(t, 430, 660);
  return {
    relief: smooth(0, 220, t),
    threshold: -0.14 + 1.18 * easeInOut(seg(t, 340, 1200)),
    zoom: 1 + 1.5 * easeIn2(seg(t, 260, 1260)),
    cover: 1 - smooth(1200, 1300, t),
    scale: 0.26 ** (1 - k),
    descent: k,
    horizon: easeOut5(seg(t, 300, 1260)),
    nameOpacity: smooth(0, 0.25, nameIn) * (1 - easeIn2(nameOut)),
    nameReveal: easeOut3(nameIn),
    nameGrow: 1 + 0.1 * easeOut3(nameOut),
    words: smooth(1220, 1500, t),
  };
}

const READY = 0;

describe('the entrance, first opening of the day (D149)', () => {
  it('starts on the flat mist of the launch screen: no relief, no name, nothing open', () => {
    const f = entranceFrame(0, 'full', READY, NEVER);
    expect(f.relief).toBe(0);
    expect(f.nameOpacity).toBe(0);
    expect(f.overlay).toBe(1);
    expect(f.cloudOpen).toBeLessThan(0);
    expect(f.words).toBe(0);
  });

  it.each([0, 120, 250, 380, 430, 560, 720, 900, 1050, 1190, 1250, 1350, 1450])(
    'follows the mockup at %i ms',
    (t) => {
      const f = entranceFrame(t, 'full', READY, NEVER);
      const m = mockup(t);
      expect(f.relief).toBeCloseTo(m.relief, 5);
      expect(f.cloudOpen).toBeCloseTo(m.threshold, 5);
      expect(f.cloudZoom).toBeCloseTo(m.zoom, 5);
      expect(f.cloudCover).toBeCloseTo(m.cover, 5);
      expect(f.islandScale).toBeCloseTo(m.scale, 5);
      expect(f.descent).toBeCloseTo(m.descent, 5);
      expect(f.horizon).toBeCloseTo(m.horizon, 5);
      expect(f.nameOpacity).toBeCloseTo(m.nameOpacity, 5);
      expect(f.nameReveal).toBeCloseTo(m.nameReveal, 5);
      expect(f.nameGrow).toBeCloseTo(m.nameGrow, 5);
      expect(f.words).toBeCloseTo(m.words, 5);
    },
  );

  it('lets the jim be a drop until it falls, then the drop falls to the basin', () => {
    expect(entranceFrame(400, 'full', READY, NEVER).jimOpacity).toBe(1);
    expect(entranceFrame(400, 'full', READY, NEVER).fall).toBeLessThan(0);
    const falling = entranceFrame(800, 'full', READY, NEVER);
    expect(falling.jimOpacity).toBe(0);
    expect(falling.fall).toBeCloseTo(seg(800, 430, 1170), 5);
    expect(falling.dropOpacity).toBe(1);
    // It vanishes into the basin and is gone once it has touched.
    expect(entranceFrame(1200, 'full', READY, NEVER).dropOpacity).toBe(0);
  });

  it('flashes and rings on the basin once the drop has touched, and lights the canals', () => {
    expect(entranceFrame(1100, 'full', READY, NEVER).splash).toBeLessThan(0);
    const touched = entranceFrame(1300, 'full', READY, NEVER);
    expect(touched.splash).toBeCloseTo(seg(1300, 1150, 1650), 5);
    expect(touched.canalReach).toBeCloseTo(easeOut3(seg(1300, 1170, 1700)), 5);
    expect(touched.canalOpacity).toBeGreaterThan(0.8);
  });

  it('is gone at 1.5 s, with the home words all there', () => {
    const end = entranceFrame(1500, 'full', READY, NEVER);
    expect(end.overlay).toBe(0);
    expect(end.words).toBe(1);
    expect(entranceMoments('full', READY, NEVER).endAt).toBe(1500);
  });

  it('never waits for the 3D garden: ready means the app and where its garden rests', () => {
    // Ready late: the name stays written at 0.43 s, nothing falls, then everything follows.
    const held = entranceFrame(900, 'full', NEVER, NEVER);
    const atHold = entranceFrame(430, 'full', READY, NEVER);
    expect(held.nameOpacity).toBeCloseTo(atHold.nameOpacity, 5);
    expect(held.fall).toBeLessThan(0);
    expect(held.islandScale).toBeCloseTo(atHold.islandScale, 5);
    const late = 1000;
    const after = entranceFrame(late + 300, 'full', late, NEVER);
    expect(after.fall).toBeCloseTo(entranceFrame(730, 'full', READY, NEVER).fall, 5);
    expect(entranceMoments('full', late, NEVER).endAt).toBe(1500 + late - 430);
  });

  it('does not wait when the app was ready before the name was written', () => {
    expect(entranceMoments('full', 200, NEVER).endAt).toBe(1500);
  });

  it('leaves in 0.25 s after a touch, the home words coming at once', () => {
    const touch = 500;
    const halfway = entranceFrame(touch + 125, 'full', READY, touch);
    expect(halfway.overlay).toBeCloseTo(0.5, 2);
    expect(halfway.words).toBeCloseTo(0.5, 2);
    expect(entranceFrame(touch + 250, 'full', READY, touch).overlay).toBe(0);
    expect(entranceMoments('full', READY, touch).endAt).toBe(touch + 250);
    // No drop lands: the phone stays silent.
    expect(entranceMoments('full', READY, touch).landsAt).toBe(NEVER);
  });

  it('waits for the app before a touch makes it leave', () => {
    expect(entranceFrame(600, 'full', NEVER, 100).overlay).toBe(1);
    expect(entranceMoments('full', 700, 100).endAt).toBe(700 + 250);
  });

  it('says when the drop lands, when the words come and when it is over, once each', () => {
    const moments = entranceMoments('full', READY, NEVER);
    expect(moments.landsAt).toBe(1170);
    expect(moments.wordsAt).toBe(1220);
    const step = entranceStep(1160, 1176, 'full', READY, NEVER);
    expect(step.landed).toBe(true);
    expect(entranceStep(1176, 1192, 'full', READY, NEVER).landed).toBe(false);
    expect(entranceStep(1210, 1226, 'full', READY, NEVER).words).toBe(true);
    expect(entranceStep(1490, 1506, 'full', READY, NEVER).ended).toBe(true);
  });

  it('says a moment that falls exactly on a frame once, on the frame after it', () => {
    expect(entranceStep(1154, 1170, 'full', READY, NEVER).landed).toBe(false);
    expect(entranceStep(1170, 1186, 'full', READY, NEVER).landed).toBe(true);
    // Reduce Motion: the mist starts to leave the frame the app is ready.
    expect(entranceStep(500, 516, 'reduced', 500, NEVER).words).toBe(true);
  });
});

describe('the entrance with Reduce Motion', () => {
  it('is the flat mist over the home already in place, which leaves in a fade of 0.3 s', () => {
    const before = entranceFrame(5000, 'reduced', NEVER, NEVER);
    expect(before.overlay).toBe(1);
    expect(before.relief).toBe(0);
    expect(before.nameOpacity).toBe(0);
    expect(before.words).toBe(1);
    expect(entranceFrame(150, 'reduced', 0, NEVER).overlay).toBeCloseTo(0.5, 2);
    expect(entranceFrame(300, 'reduced', 0, NEVER).overlay).toBe(0);
    expect(entranceMoments('reduced', 40, NEVER)).toEqual({
      landsAt: NEVER,
      wordsAt: 40,
      endAt: 340,
    });
  });
});

describe('the instants the iOS check photographs', () => {
  it('are the mist with the name, the clouds opening and the arrival', () => {
    const name = entranceFrame(CHECK_INSTANTS_MS.name, 'full', READY, NEVER);
    expect(name.nameReveal).toBeGreaterThan(0.95);
    expect(name.relief).toBe(1);
    const clouds = entranceFrame(CHECK_INSTANTS_MS.clouds, 'full', READY, NEVER);
    expect(clouds.cloudOpen).toBeGreaterThan(0.2);
    expect(clouds.cloudOpen).toBeLessThan(0.9);
    const arrival = entranceFrame(CHECK_INSTANTS_MS.arrival, 'full', READY, NEVER);
    expect(arrival.splash).toBeGreaterThan(0);
    expect(arrival.words).toBeGreaterThan(0);
    expect(arrival.overlay).toBeGreaterThan(0);
  });
});
