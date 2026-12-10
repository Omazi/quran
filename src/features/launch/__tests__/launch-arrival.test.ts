/**
 * The arrival of the launch (D140, second round): the water opens on the fountain seen close and
 * the camera steps back to the home, whose words only come at the end; and the edge of that water
 * is a light that fades into the paper, never a drawn line.
 */
import { launchPage } from '@/ui';

import {
  CHECK_INSTANTS_MS,
  NEVER,
  SKIP_MS,
  TIMELINES,
  launchMoments,
  launchPlan,
  launchStep,
  thresholdPlan,
} from '../launch-timeline';
import { pageLayout, wetEdgeBand, wetEdgeRadius } from '../page-geometry';
import {
  launchArrival,
  onLaunchArrival,
  resetLaunchSession,
  setLaunchArrival,
} from '../launch-session';

const full = launchPlan('full');
const brief = launchPlan('brief');
const reduced = launchPlan('reduced');

describe('the camera steps back from the fountain to the home (D140)', () => {
  it('starts 0.15 s after the water opens and takes 0.6 s: the mockup’s 1.0 s to 1.6 s', () => {
    const m = launchMoments(full, 0, NEVER);
    expect(m.leavesAt).toBe(850);
    expect(m.cameraAt).toBe(1000);
    expect(m.cameraMs).toBe(600);
    expect(m.cameraAt + m.cameraMs).toBe(m.endAt);
  });

  it('the brief version steps back in its own time, ending with it', () => {
    const m = launchMoments(brief, 0, NEVER);
    expect(m.cameraAt).toBeGreaterThan(m.leavesAt);
    expect(m.cameraAt + m.cameraMs).toBe(m.endAt);
    expect(m.cameraMs).toBeLessThan(TIMELINES.full.cameraMs);
  });

  it('the threshold (D113) steps back too, over its own longer opening', () => {
    const m = launchMoments(thresholdPlan('full'), 0, NEVER);
    expect(m.cameraAt).toBeGreaterThan(m.leavesAt);
    expect(m.cameraAt + m.cameraMs).toBe(m.endAt);
  });

  it('with Reduce Motion nothing moves: no camera at all', () => {
    const m = launchMoments(reduced, 0, NEVER);
    expect(m.cameraAt).toBe(NEVER);
    expect(m.cameraMs).toBe(0);
    expect(launchMoments(thresholdPlan('reduced'), 0, NEVER).cameraAt).toBe(NEVER);
  });

  it('a touch brings the camera home with the rest, in the skip’s own 0.32 s', () => {
    const m = launchMoments(full, 0, 500);
    expect(m.cameraAt).toBe(500);
    expect(m.cameraMs).toBe(SKIP_MS);
    expect(m.cameraAt + m.cameraMs).toBe(m.endAt);
  });

  it('the frames say when the camera must start, once', () => {
    const before = launchStep(980, 996, full, 0, NEVER);
    expect(before.camera).toBe(false);
    expect(launchStep(996, 1012, full, 0, NEVER).camera).toBe(true);
    expect(launchStep(1012, 1028, full, 0, NEVER).camera).toBe(false);
  });
});

describe('the launch tells the garden how to arrive', () => {
  beforeEach(() => resetLaunchSession());

  it('says nothing before the launch starts', () => {
    expect(launchArrival()).toEqual({ phase: 'none' });
  });

  it('holds the camera on the fountain, then asks it to step back, and tells its listeners', () => {
    const heard: string[] = [];
    const stop = onLaunchArrival(() => heard.push(launchArrival().phase));
    setLaunchArrival({ phase: 'held', at: { x: 0.66, y: 0.65 } });
    expect(launchArrival()).toEqual({ phase: 'held', at: { x: 0.66, y: 0.65 } });
    setLaunchArrival({ phase: 'back', ms: 600 });
    expect(launchArrival()).toEqual({ phase: 'back', ms: 600 });
    stop();
    setLaunchArrival({ phase: 'none' });
    expect(heard).toEqual(['held', 'back']);
  });

  it('a new cold start forgets it', () => {
    setLaunchArrival({ phase: 'held', at: { x: 0.66, y: 0.65 } });
    resetLaunchSession();
    expect(launchArrival()).toEqual({ phase: 'none' });
  });
});

describe('the edge of the water is a light, not a line (D140, second round)', () => {
  const layout = pageLayout(393, 852);

  it('at 1.0 s the page still holds the water well inside the screen, as the mockup shows it', () => {
    // The opening at the check’s instant (`launch-water`), from the timeline’s spring.
    const radius = wetEdgeRadius(0.4377, layout.reach);
    expect(radius).toBeGreaterThan(220);
    expect(radius).toBeLessThan(260);
    // The clear water inside the soft band: the mockup’s 141 points of half width.
    expect(radius - wetEdgeBand(radius)).toBeGreaterThan(125);
    expect(radius - wetEdgeBand(radius)).toBeLessThan(160);
  });

  it('the soft band is a share of the opening, capped so the page clears without a vignette', () => {
    expect(wetEdgeBand(100)).toBeCloseTo(100 * launchPage.wetEdge.band.share, 5);
    expect(wetEdgeBand(10000)).toBe(launchPage.wetEdge.band.max);
  });

  it('nothing is drawn on the water: no lit lip, and the tint of the water stays a tint', () => {
    const edge = launchPage.wetEdge as unknown as Record<string, unknown>;
    expect(edge.lip).toBeUndefined();
    const band = wetEdgeBand(240);
    for (const step of [launchPage.wetEdge.soak.wide, launchPage.wetEdge.soak.near]) {
      expect(step.depth * band).toBeGreaterThan(20);
      expect(step.opacity).toBeLessThanOrEqual(0.12);
    }
  });

  it('the paper comes back over the band without a stair: no step worth more than a twentieth', () => {
    const { fade } = launchPage.wetEdge;
    expect(fade.length).toBeGreaterThanOrEqual(16);
    // The strokes are drawn in order, the widest and faintest first: each one reaches less far.
    for (let i = 1; i < fade.length; i += 1) {
      expect(fade[i]!.depth).toBeLessThan(fade[i - 1]!.depth);
      expect(fade[i]!.opacity).toBeGreaterThan(fade[i - 1]!.opacity);
    }
    expect(fade[0]!.depth).toBe(1);
    // How much paper is left at a depth `s` of the band: every stroke that reaches at least there.
    const paperAt = (s: number) =>
      1 -
      fade.filter((step) => step.depth >= s).reduce((left, step) => left * (1 - step.opacity), 1);
    // All of the paper on the line, nothing of it at the band's inner end.
    expect(paperAt(0.001)).toBeGreaterThan(0.95);
    expect(paperAt(1)).toBeLessThan(0.1);
    let before = paperAt(0.001);
    let worst = 0;
    for (const step of fade.slice().reverse()) {
      const now = paperAt(step.depth);
      expect(now).toBeLessThanOrEqual(before + 1e-9);
      worst = Math.max(worst, before - now);
      before = now;
    }
    expect(worst).toBeLessThanOrEqual(0.06);
  });
});

describe('the check’s own picture of the water (`launch-water`)', () => {
  it('is taken at the instant the camera is still on the fountain', () => {
    expect(CHECK_INSTANTS_MS.water).toBe(launchMoments(full, 0, NEVER).cameraAt);
  });
});
