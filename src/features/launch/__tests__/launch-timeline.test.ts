import { onUiRuntime } from '@/ui/test-support/ui-runtime';

import { JEEM_DOT, PEN, PEN_INDEX, PEN_LENGTHS } from '../launch-ink';
import {
  CHECK_INSTANTS_MS,
  LAUNCH_SETTINGS,
  NEVER,
  REDUCED_TIMELINES,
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
const reducedBrief = launchPlan('reduced', 'brief');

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

describe('the decisions of D139 (« La page enluminée »)', () => {
  it('plays the full version at the first opening of the day and the brief one after, with the haptic', () => {
    expect(LAUNCH_SETTINGS).toEqual({ form: 'daily', haptic: true });
  });

  it('keeps the mockup’s instants: the gold 0.05 → 0.45 s, the name 0.1 → 0.55 s, the drop 0.65 → 0.85 s', () => {
    expect(TIMELINES.full).toMatchObject({
      goldFrom: 50,
      goldMs: 400,
      inkStart: 100,
      setAt: 550,
      dropAt: 650,
      fallMs: 200,
      fall: 96,
    });
  });
});

describe('the full launch (1.7 s at most), when the app is ready at once', () => {
  it('lands the drop at 0.85 s, opens the water at once and is gone at 1.6 s', () => {
    expect(launchMoments(full, 0, NEVER)).toEqual({
      impactAt: 850,
      leavesAt: 850,
      endAt: 1600,
      coveredAt: 0,
      // The camera of the garden leaves the fountain at 1.0 s and is home at 1.6 s (D140).
      cameraAt: 1000,
      cameraMs: 600,
    });
  });

  it('starts on the native launch screen’s flat paper: no gold, no light, nothing written', () => {
    const first = launchFrame(0, full, 0, NEVER);
    expect(first.sweep).toBe(0);
    expect(first.paperLight).toBe(0);
    expect(first.strokes.every((written) => written === 0)).toBe(true);
    expect(first.dots.every((set) => set === 0)).toBe(true);
    expect(first.leaf).toBe(0);
    expect(first.nibStroke).toBe(-1);
    expect(first.dropOpacity).toBe(0);
    expect(first.front).toBe(0);
    expect(first.overlayOpacity).toBe(1);
  });

  it('lays the gold turning from the top, from 0.05 to 0.45 s, as the paper’s grain appears', () => {
    expect(launchFrame(50, full, 0, NEVER).sweep).toBe(0);
    const half = launchFrame(250, full, 0, NEVER).sweep;
    expect(half).toBeGreaterThan(0.2);
    expect(half).toBeLessThan(0.8);
    expect(launchFrame(450, full, 0, NEVER).sweep).toBe(1);
    expect(launchFrame(450, full, 0, NEVER).paperLight).toBe(1);
    const run = frames(full, 0, NEVER, 500);
    run.slice(1).forEach(({ frame }, i) => {
      expect(frame.sweep).toBeGreaterThanOrEqual(run[i]!.frame.sweep);
    });
  });

  it('writes the name from 0.1 to 0.55 s, right to left, the jim first and the kaf’s sign last', () => {
    const { inkEnd } = full.ink;
    const start = (id: keyof typeof PEN_INDEX) => full.ink.strokes[PEN_INDEX[id]]![0];
    const end = (id: keyof typeof PEN_INDEX) => full.ink.strokes[PEN_INDEX[id]]![1];
    expect(start('jeem')).toBe(TIMELINES.full.inkStart);
    expect(start('jeem')).toBeLessThan(start('noon'));
    expect(start('noon')).toBeLessThan(start('ta'));
    expect(start('ta')).toBeLessThan(start('stem'));
    expect(start('stem')).toBe(start('bowl'));
    expect(start('hamza')).toBeGreaterThan(end('bowl'));
    expect(inkEnd).toBeGreaterThan(500);
    expect(inkEnd).toBeLessThanOrEqual(550);
  });

  it('has every stroke as long as the pen goes (a stroke of the hand, not a dot)', () => {
    expect(PEN_LENGTHS).toHaveLength(PEN.length);
    expect(PEN.map((stroke) => stroke.id)).toEqual(['jeem', 'noon', 'ta', 'stem', 'bowl', 'hamza']);
    for (const length of PEN_LENGTHS) expect(length).toBeGreaterThan(100);
  });

  it('sets the leaf and the dots from 0.55 to 0.65 s, never while the pen writes', () => {
    const writing = launchFrame(500, full, 0, NEVER);
    expect(writing.leaf).toBe(0);
    expect(writing.dots.every((set) => set === 0)).toBe(true);
    const set = launchFrame(650, full, 0, NEVER);
    expect(set.leaf).toBe(1);
    expect(set.dots.every((value) => value === 1)).toBe(true);
    expect(set.dropOpacity).toBe(1);
  });

  it('lights the nib only while the pen writes', () => {
    const writing = launchFrame(150, full, 0, NEVER);
    expect(writing.nibStroke).toBe(PEN_INDEX.jeem);
    expect(writing.nibAlong).toBeGreaterThan(0);
    expect(launchFrame(full.ink.inkEnd + 1, full, 0, NEVER).nibStroke).toBe(-1);
  });

  it('lets the page drink the drop: the medallion fades by 1.15 s, the page’s rule dims, the water opens', () => {
    expect(launchFrame(849, full, 0, NEVER).dropOpacity).toBe(1);
    expect(launchFrame(850, full, 0, NEVER).dropOpacity).toBe(0);
    expect(launchFrame(850, full, 0, NEVER).front).toBe(0);
    expect(launchFrame(1150, full, 0, NEVER).medallionOpacity).toBe(0);
    expect(launchFrame(1150, full, 0, NEVER).markOpacity).toBe(0);
    // Most of the screen is open at 1.15 s, where the mockup's camera starts to step back.
    expect(launchFrame(1150, full, 0, NEVER).front).toBeGreaterThan(0.75);
    expect(launchFrame(1000, full, 0, NEVER).frameOpacity).toBeLessThan(1);
    const last = launchFrame(1600, full, 0, NEVER);
    expect(last.front).toBe(1);
    expect(last.overlayOpacity).toBe(0);
    expect(last.frameOpacity).toBe(0);
  });

  it('never runs backwards: the gold only turns, the opening only widens, the paper only goes', () => {
    const run = frames(full, 0, NEVER, 1700);
    run.slice(1).forEach(({ frame }, i) => {
      const before = run[i]!.frame;
      expect(frame.front).toBeGreaterThanOrEqual(before.front);
      expect(frame.overlayOpacity).toBeLessThanOrEqual(before.overlayOpacity);
      expect(frame.medallionOpacity).toBeLessThanOrEqual(before.medallionOpacity);
      frame.strokes.forEach((written, s) => {
        expect(written).toBeGreaterThanOrEqual(before.strokes[s] ?? 0);
      });
    });
  });

  it('feels the impact once, on the frame the drop lands', () => {
    let landings = 0;
    for (let t = 0; t < 1700; t += 16) {
      const step = launchStep(t, t + 16, full, 0, NEVER);
      if (step.landed) {
        landings += 1;
        expect(t + 16).toBeGreaterThanOrEqual(850);
        expect(t).toBeLessThan(850);
      }
    }
    expect(landings).toBe(1);
  });

  it('names the instants the screen check holds: the gold, the page before the drop, the water', () => {
    expect(CHECK_INSTANTS_MS).toEqual({ gold: 350, page: 640, water: 1000 });
    const page = launchFrame(CHECK_INSTANTS_MS.page, full, 0, NEVER);
    expect(page.sweep).toBe(1);
    expect(page.strokes.every((written) => written === 1)).toBe(true);
    expect(page.front).toBe(0);
    const water = launchFrame(CHECK_INSTANTS_MS.water, full, 0, NEVER);
    expect(water.front).toBeGreaterThan(0);
    expect(water.front).toBeLessThan(1);
  });
});

describe('when the app is not ready', () => {
  it('holds the drop, heavy and breathing, and keeps the page closed', () => {
    const waiting = launchFrame(6000, full, NEVER, NEVER);
    expect(waiting.front).toBe(0);
    expect(waiting.dropOpacity).toBe(1);
    expect(waiting.sweep).toBe(1);
    expect(waiting.dropY).toBeLessThanOrEqual(2.5 + 1.5);
    expect(launchMoments(full, NEVER, NEVER).impactAt).toBeGreaterThanOrEqual(NEVER);
    expect(launchStep(5999, 6000, full, NEVER, NEVER)).toEqual({
      landed: false,
      left: false,
      ended: false,
      covered: false,
      camera: false,
    });
  });

  it('lets it fall as soon as it is, with no jump', () => {
    expect(launchMoments(full, 2500, NEVER)).toEqual({
      impactAt: 2700,
      leavesAt: 2700,
      endAt: 3450,
      coveredAt: 0,
      cameraAt: 2850,
      cameraMs: 600,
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
      cameraAt: 1200,
      cameraMs: SKIP_MS,
    });
  });
});

describe('a touch', () => {
  it('opens on the first screen in 0.32 s at any moment, silently before the impact', () => {
    for (const touchAt of [0, 200, 500, 700, 849]) {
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
    const moments = launchMoments(full, 0, 1000);
    expect(moments.impactAt).toBe(850);
    expect(moments.endAt).toBe(1000 + SKIP_MS);
  });

  it('never makes anything jump back', () => {
    const run = frames(full, 0, 300, 700);
    run.slice(1).forEach(({ frame }, i) => {
      const before = run[i]!.frame;
      expect(frame.front).toBeGreaterThanOrEqual(before.front);
      expect(frame.markOpacity).toBeLessThanOrEqual(before.markOpacity + 1e-9);
      expect(frame.overlayOpacity).toBeLessThanOrEqual(before.overlayOpacity);
    });
  });
});

describe('the brief version (0.9 s), at the next openings of the day', () => {
  it('starts on the flat paper, shows the page already drawn, lets the drop fall at once', () => {
    expect(launchMoments(brief, 0, NEVER)).toEqual({
      impactAt: 340,
      leavesAt: 340,
      endAt: 900,
      coveredAt: 0,
      cameraAt: 450,
      cameraMs: 450,
    });
    const first = launchFrame(0, brief, 0, NEVER);
    expect(first.page).toBe(0);
    expect(first.paperLight).toBe(0);
    const drawn = launchFrame(TIMELINES.brief.pageInMs, brief, 0, NEVER);
    expect(drawn.page).toBe(1);
    expect(drawn.sweep).toBe(1);
    expect(drawn.strokes.every((written) => written === 1)).toBe(true);
    expect(drawn.leaf).toBe(1);
    expect(drawn.nibStroke).toBe(-1);
  });
});

describe('Reduce Motion: nothing turns or falls, the page appears, the home fades in (0.4 s)', () => {
  it('lasts as long as the motion it replaces: 1.7 s the first time of the day', () => {
    expect(REDUCED_TIMELINES.full).toEqual({ fadeIn: 300, hold: 1300, fadeOut: 400 });
    expect(launchMoments(reduced, 0, NEVER)).toEqual({
      impactAt: NEVER,
      leavesAt: 1300,
      endAt: 1700,
      coveredAt: 0,
      // Nothing moves with Reduce Motion: no camera at all (motion.md › Make motion optional).
      cameraAt: NEVER,
      cameraMs: 0,
    });
    const shown = launchFrame(1000, reduced, 0, NEVER);
    expect(shown.strokes.every((value) => value === 1)).toBe(true);
    expect(shown.sweep).toBe(1);
    expect(shown.page).toBe(1);
    expect(shown.leaf).toBe(1);
    expect(shown.markOpacity).toBe(1);
    expect(shown.markScale).toBe(1);
    expect(shown.dropY).toBe(0);
    expect(shown.front).toBe(0);
    expect(shown.nibStroke).toBe(-1);
    expect(launchFrame(0, reduced, 0, NEVER).page).toBe(0);
    expect(launchFrame(1700, reduced, 0, NEVER).overlayOpacity).toBe(0);
  });

  it('and 0.9 s at the next openings of the day', () => {
    expect(REDUCED_TIMELINES.brief).toEqual({ fadeIn: 120, hold: 500, fadeOut: 400 });
    expect(launchMoments(reducedBrief, 0, NEVER).endAt).toBe(900);
  });

  it('waits for the app, and a touch fades it out in 0.32 s', () => {
    expect(launchMoments(reduced, 2500, NEVER).endAt).toBe(2900);
    expect(launchMoments(reduced, 0, 500)).toEqual({
      impactAt: NEVER,
      leavesAt: 500,
      endAt: 500 + SKIP_MS,
      coveredAt: 0,
      cameraAt: NEVER,
      cameraMs: 0,
    });
  });

  it('never vibrates', () => {
    for (let t = 0; t < 1800; t += 16) {
      expect(launchStep(t, t + 16, reduced, 0, NEVER).landed).toBe(false);
    }
  });
});

describe('on the UI runtime of a device (D71)', () => {
  it('computes the same frames and moments as here', () => {
    const frame = onUiRuntime(launchFrame);
    const moments = onUiRuntime(launchMoments);
    const step = onUiRuntime(launchStep);
    for (const t of [0, 200, 600, 900, 1200, 1700]) {
      expect(frame(t, full, 0, NEVER)).toEqual(launchFrame(t, full, 0, NEVER));
      expect(frame(t, full, NEVER, 400)).toEqual(launchFrame(t, full, NEVER, 400));
      expect(frame(t, brief, 0, NEVER)).toEqual(launchFrame(t, brief, 0, NEVER));
      expect(frame(t, reduced, 0, NEVER)).toEqual(launchFrame(t, reduced, 0, NEVER));
    }
    expect(moments(brief, 0, NEVER)).toEqual(launchMoments(brief, 0, NEVER));
    expect(step(840, 856, full, 0, NEVER).landed).toBe(true);
    expect(frame(800, full, 0, NEVER).dots[JEEM_DOT]).toBe(1);
  });
});
