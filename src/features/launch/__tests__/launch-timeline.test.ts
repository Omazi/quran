import { onUiRuntime } from '@/ui/test-support/ui-runtime';

import { JEEM_DOT, PEN, PEN_INDEX, PEN_LENGTHS } from '../launch-ink';
import {
  LAUNCH_SETTINGS,
  NEVER,
  REDUCED_TIMELINE,
  SKIP_MS,
  TIMELINES,
  launchFrame,
  launchMoments,
  launchPlan,
  launchStep,
  type LaunchFrame,
} from '../launch-timeline';

const full = launchPlan('full');
const brief = launchPlan('brief');
const reduced = launchPlan('reduced');

/** Every frame of a launch, 16 ms apart, until `until`. */
function frames(
  plan: typeof full,
  readyAt: number,
  touchAt: number,
  until: number,
): { t: number; frame: LaunchFrame }[] {
  const out: { t: number; frame: LaunchFrame }[] = [];
  for (let t = 0; t <= until; t += 16) {
    out.push({ t, frame: launchFrame(t, plan, readyAt, touchAt) });
  }
  return out;
}

describe('the owner’s switches (30 November 2026)', () => {
  it('plays the full version at every opening, in gold, with the haptic', () => {
    expect(LAUNCH_SETTINGS).toEqual({ form: 'full', ink: 'gold', haptic: true });
  });

  it('keeps the mockup’s values of the full version: pen 0.75 ms a unit, hang 420, drop 1850, fall 240, ripple 1100', () => {
    expect(TIMELINES.full).toMatchObject({
      penMsPerUnit: 0.75,
      hangMs: 420,
      dropAt: 1850,
      fallMs: 240,
      frontMs: 1100,
    });
    expect(REDUCED_TIMELINE).toEqual({ fadeIn: 300, hold: 1600, fadeOut: 400 });
  });
});

describe('the full launch, when the app is ready at once', () => {
  it('lands the drop at 2.09 s, opens the water at 2.13 s and ends at 3.23 s', () => {
    expect(launchMoments(full, 0, NEVER)).toEqual({
      impactAt: 2090,
      leavesAt: 2130,
      endAt: 3230,
      coveredAt: 0,
    });
  });

  it('writes the name in about 1.3 s, right to left, the jim first and the kaf’s sign last', () => {
    const { inkEnd } = full.ink;
    const start = (id: keyof typeof PEN_INDEX) => full.ink.strokes[PEN_INDEX[id]]![0];
    const end = (id: keyof typeof PEN_INDEX) => full.ink.strokes[PEN_INDEX[id]]![1];
    expect(start('jeem')).toBe(TIMELINES.full.inkStart);
    expect(start('jeem')).toBeLessThan(start('noon'));
    expect(start('noon')).toBeLessThan(start('ta'));
    expect(start('ta')).toBeLessThan(start('stem'));
    // The kaf leaves its knot both ways at once.
    expect(start('stem')).toBe(start('bowl'));
    expect(start('hamza')).toBeGreaterThan(end('bowl'));
    expect(inkEnd).toBeGreaterThan(1100);
    expect(inkEnd).toBeLessThan(1500);
  });

  it('has every stroke as long as the pen goes (a stroke of the hand, not a dot)', () => {
    expect(PEN_LENGTHS).toHaveLength(PEN.length);
    expect(PEN.map((stroke) => stroke.id)).toEqual(['jeem', 'noon', 'ta', 'stem', 'bowl', 'hamza']);
    for (const length of PEN_LENGTHS) expect(length).toBeGreaterThan(100);
  });

  it('starts on plain water: nothing written, no light, the water closed', () => {
    const first = launchFrame(0, full, 0, NEVER);
    expect(first.strokes.every((written) => written === 0)).toBe(true);
    expect(first.dots.every((set) => set === 0)).toBe(true);
    expect(first.leaf).toBe(0);
    expect(first.nibStroke).toBe(-1);
    expect(first.dropOpacity).toBe(0);
    expect(first.pool).toBe(0);
    expect(first.front).toBe(0);
    expect(first.overlayOpacity).toBe(1);
  });

  it('has the whole name before the drop grows heavy, its dots and its leaf as it lets go', () => {
    const T = TIMELINES.full;
    const written = launchFrame(full.ink.inkEnd, full, 0, NEVER);
    expect(written.strokes.every((value) => value === 1)).toBe(true);
    const letGo = launchFrame(T.dropAt, full, 0, NEVER);
    expect(letGo.dots.every((value) => value === 1)).toBe(true);
    // The leaf finishes opening as the drop lets go (the mockup's 650 ms).
    expect(letGo.leaf).toBeGreaterThan(0.99);
    expect(letGo.dropOpacity).toBe(1);
    expect(full.ink.inkEnd).toBeLessThan(T.dropAt - T.hangMs);
  });

  it('lights the nib only while the pen writes', () => {
    const writing = launchFrame(200, full, 0, NEVER);
    expect(writing.nibStroke).toBe(PEN_INDEX.jeem);
    expect(writing.nibAlong).toBeGreaterThan(0);
    expect(launchFrame(full.ink.inkEnd + 1, full, 0, NEVER).nibStroke).toBe(-1);
  });

  it('opens the water from where the drop landed, and nothing of it is left at the end', () => {
    const { impactAt, endAt } = launchMoments(full, 0, NEVER);
    expect(launchFrame(impactAt - 1, full, 0, NEVER).dropOpacity).toBe(1);
    expect(launchFrame(impactAt, full, 0, NEVER).dropOpacity).toBe(0);
    const last = launchFrame(endAt, full, 0, NEVER);
    expect(last.front).toBe(1);
    expect(last.overlayOpacity).toBe(0);
    expect(last.markOpacity).toBe(0);
  });

  it('never runs backwards: the opening only widens, the water only goes', () => {
    const run = frames(full, 0, NEVER, 3300);
    run.slice(1).forEach(({ frame }, i) => {
      const before = run[i]!.frame;
      expect(frame.front).toBeGreaterThanOrEqual(before.front);
      expect(frame.overlayOpacity).toBeLessThanOrEqual(before.overlayOpacity);
      frame.strokes.forEach((written, s) => {
        expect(written).toBeGreaterThanOrEqual(before.strokes[s] ?? 0);
      });
    });
  });

  it('feels the impact once, on the frame the drop lands', () => {
    let landings = 0;
    for (let t = 0; t < 3300; t += 16) {
      const step = launchStep(t, t + 16, full, 0, NEVER);
      if (step.landed) {
        landings += 1;
        expect(t + 16).toBeGreaterThanOrEqual(2090);
        expect(t).toBeLessThan(2090);
      }
    }
    expect(landings).toBe(1);
  });
});

describe('when the app is not ready', () => {
  it('holds the drop, heavy and breathing, and keeps the water closed', () => {
    const waiting = launchFrame(6000, full, NEVER, NEVER);
    expect(waiting.front).toBe(0);
    expect(waiting.dropOpacity).toBe(1);
    expect(waiting.dropY).toBeLessThanOrEqual(2.5 + 1.5);
    expect(launchMoments(full, NEVER, NEVER).impactAt).toBeGreaterThanOrEqual(NEVER);
    expect(launchStep(5999, 6000, full, NEVER, NEVER)).toEqual({
      landed: false,
      left: false,
      ended: false,
      covered: false,
    });
  });

  it('lets it fall as soon as it is, with no jump', () => {
    expect(launchMoments(full, 2500, NEVER)).toEqual({
      impactAt: 2740,
      leavesAt: 2780,
      endAt: 3880,
      coveredAt: 0,
    });
    const before = launchFrame(2499, full, NEVER, NEVER);
    const at = launchFrame(2500, full, 2500, NEVER);
    expect(Math.abs(at.dropY - before.dropY)).toBeLessThan(0.5);
    expect(Math.abs(at.dropStretch - before.dropStretch)).toBeLessThan(0.05);
  });

  it('a touch waits for the app too, then resolves in 0.32 s', () => {
    expect(launchMoments(full, NEVER, 300).endAt).toBeGreaterThanOrEqual(NEVER);
    expect(launchMoments(full, 1200, 300)).toEqual({
      impactAt: NEVER,
      leavesAt: 1200,
      endAt: 1200 + SKIP_MS,
      coveredAt: 0,
    });
  });
});

describe('a touch', () => {
  it('opens on the first screen in 0.32 s at any moment, silently before the impact', () => {
    for (const touchAt of [0, 500, 1300, 2000, 2089]) {
      const moments = launchMoments(full, 0, touchAt);
      expect(moments.endAt - touchAt).toBeLessThanOrEqual(SKIP_MS);
      expect(moments.impactAt).toBe(NEVER);
      const end = launchFrame(moments.endAt, full, 0, touchAt);
      expect(end.overlayOpacity).toBe(0);
      expect(end.front).toBe(1);
      expect(end.dropOpacity).toBe(0);
    }
  });

  it('after the impact keeps the haptic that was felt, and only hurries the end', () => {
    const moments = launchMoments(full, 0, 2500);
    expect(moments.impactAt).toBe(2090);
    expect(moments.endAt).toBe(2500 + SKIP_MS);
  });

  it('never makes anything jump back', () => {
    const run = frames(full, 0, 900, 1300);
    run.slice(1).forEach(({ frame }, i) => {
      const before = run[i]!.frame;
      expect(frame.front).toBeGreaterThanOrEqual(before.front);
      expect(frame.markOpacity).toBeLessThanOrEqual(before.markOpacity + 1e-9);
      expect(frame.overlayOpacity).toBeLessThanOrEqual(before.overlayOpacity);
    });
  });
});

describe('the brief version (kept for the owner to compare)', () => {
  it('is the same gesture in about 1.24 s', () => {
    const moments = launchMoments(brief, 0, NEVER);
    expect(moments.impactAt).toBe(690);
    expect(moments.endAt).toBe(1230);
    expect(brief.ink.inkEnd).toBeLessThan(TIMELINES.brief.dropAt);
  });
});

describe('Reduce Motion', () => {
  it('moves nothing: the finished name fades in, stays, and all fades out in 2.0 s', () => {
    expect(launchMoments(reduced, 0, NEVER)).toEqual({
      impactAt: NEVER,
      leavesAt: 1600,
      endAt: 2000,
      coveredAt: 0,
    });
    const shown = launchFrame(1000, reduced, 0, NEVER);
    expect(shown.strokes.every((value) => value === 1)).toBe(true);
    expect(shown.leaf).toBe(1);
    expect(shown.markOpacity).toBe(1);
    expect(shown.markScale).toBe(1);
    expect(shown.dropY).toBe(0);
    expect(shown.front).toBe(0);
    expect(shown.nibStroke).toBe(-1);
    expect(launchFrame(0, reduced, 0, NEVER).markOpacity).toBe(0);
    expect(launchFrame(2000, reduced, 0, NEVER).overlayOpacity).toBe(0);
  });

  it('waits for the app, and a touch fades it out in 0.32 s', () => {
    expect(launchMoments(reduced, 2500, NEVER).endAt).toBe(2900);
    expect(launchMoments(reduced, 0, 500)).toEqual({
      impactAt: NEVER,
      leavesAt: 500,
      endAt: 500 + SKIP_MS,
      coveredAt: 0,
    });
  });

  it('never vibrates', () => {
    for (let t = 0; t < 2100; t += 16) {
      expect(launchStep(t, t + 16, reduced, 0, NEVER).landed).toBe(false);
    }
  });
});

describe('on the UI runtime of a device (D71)', () => {
  it('computes the same frames and moments as here', () => {
    const frame = onUiRuntime(launchFrame);
    const moments = onUiRuntime(launchMoments);
    const step = onUiRuntime(launchStep);
    for (const t of [0, 400, 1500, 2100, 2600, 3300]) {
      expect(frame(t, full, 0, NEVER)).toEqual(launchFrame(t, full, 0, NEVER));
      expect(frame(t, full, NEVER, 900)).toEqual(launchFrame(t, full, NEVER, 900));
      expect(frame(t, reduced, 0, NEVER)).toEqual(launchFrame(t, reduced, 0, NEVER));
    }
    expect(moments(brief, 0, NEVER)).toEqual(launchMoments(brief, 0, NEVER));
    expect(step(2080, 2096, full, 0, NEVER).landed).toBe(true);
    expect(frame(2000, full, 0, NEVER).dots[JEEM_DOT]).toBe(1);
  });
});
