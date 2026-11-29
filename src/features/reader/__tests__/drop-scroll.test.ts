/**
 * The reader's drop follows the finger before its page counts, then gravity finishes its fall
 * (owner's decision of 29 November 2026, D65): the pure rules behind it, with no screen. Which page
 * is waiting for its drop, how far the scroll has brought it, where the drop is and how big for a
 * scroll position, how it hands off to the time-based fall at the speed it had, and how scrolling
 * back undoes it.
 */

import { READER_CONFIG } from '../config';
import { dropFrame, dropTimings, FORM_FROM_SCALE, FORM_SAG_POINTS } from '../drop-moment';
import {
  dropFinishAt,
  dropPathPoint,
  handoffVelocity,
  planDropFinish,
  scrollDropFrame,
  scrollDropPose,
  scrollDropProgress,
  scrollDropRamp,
  smoothedVelocity,
} from '../drop-scroll';
import {
  createReadingTracker,
  nextDropPage,
  observeReading,
  type PageProgress,
  type ReadingRules,
  type SectionExtent,
} from '../scroll-reading';

const { formShare, travelShare, overshootShare, staleVelocityMs, maxHandoffSpeedRatio } =
  READER_CONFIG.drop.scroll;
const FROM = { x: 20, y: 500 };
const TO = { x: 195, y: 596 };
const FALL_MS = dropTimings(FROM.y, TO.y).fallMs;
/** The speed, in shares of the fall per millisecond, the time-based fall lands with. */
const LANDING_SPEED = 2 / FALL_MS;

describe('how far the scroll has brought the drop: the end of its page against the screen', () => {
  const HEIGHT = 800;
  const ramp = scrollDropRamp(HEIGHT);

  it('takes a quarter of a screen, from the end of the page that far below the screen to its edge', () => {
    expect(ramp).toBe(HEIGHT * READER_CONFIG.drop.scroll.rampScreens);
    // The page ends a ramp below the bottom of the screen: nothing yet.
    expect(scrollDropProgress(1000 + HEIGHT + ramp, 1000, HEIGHT, ramp)).toBe(0);
    // Its end reaches the bottom of the screen: the threshold where it counts.
    expect(scrollDropProgress(1000 + HEIGHT, 1000, HEIGHT, ramp)).toBe(1);
    expect(scrollDropProgress(1000 + HEIGHT + ramp * 0.6, 1000, HEIGHT, ramp)).toBeCloseTo(0.4);
  });

  it('goes below 0 further away and past 1 once the end is on screen, so both sides are known', () => {
    expect(scrollDropProgress(1000 + HEIGHT + ramp * 2, 1000, HEIGHT, ramp)).toBeCloseTo(-1);
    expect(scrollDropProgress(1000 + HEIGHT - ramp / 2, 1000, HEIGHT, ramp)).toBeCloseTo(1.5);
  });

  it('refuses a screen with no height', () => {
    expect(() => scrollDropRamp(0)).toThrow(RangeError);
    expect(() => scrollDropRamp(Number.NaN)).toThrow(RangeError);
  });
});

describe('the drop at a scroll position: it beads, slides with the finger, and undoes it', () => {
  it('is not there before the page is near its end', () => {
    expect(scrollDropPose(0).opacity).toBe(0);
    expect(scrollDropPose(-0.5).opacity).toBe(0);
    expect(scrollDropPose(Number.NaN).opacity).toBe(0);
  });

  it('beads on the thread first, from a fifth of its size to its size, sagging a little', () => {
    const early = scrollDropPose(formShare * 0.5);
    expect(early.s).toBe(0);
    expect(early.scale).toBeCloseTo(FORM_FROM_SCALE + (1 - FORM_FROM_SCALE) * 0.5);
    expect(early.sag).toBeCloseTo(FORM_SAG_POINTS * 0.5);
    const formed = scrollDropPose(formShare);
    expect(formed).toEqual({ s: 0, scale: 1, opacity: 1, sag: FORM_SAG_POINTS });
  });

  it('then slides toward the pill in step with the scroll, up to its share at the threshold', () => {
    expect(scrollDropPose(0.4).s).toBe(0);
    expect(scrollDropPose(0.75).s).toBeCloseTo(travelShare / 2);
    expect(scrollDropPose(0.8).s).toBeCloseTo(travelShare * 0.6);
    expect(scrollDropPose(1).s).toBeCloseTo(travelShare);
  });

  it('is the same drop going back: scrolling back up returns it, then shrinks it away', () => {
    const forward = [0.2, 0.5, 0.8, 1].map((progress) => scrollDropPose(progress));
    const back = [1, 0.8, 0.5, 0.2].map((progress) => scrollDropPose(progress));
    expect(back).toEqual([...forward].reverse());
    expect(scrollDropPose(0.8).s).toBeGreaterThan(scrollDropPose(0.6).s);
    expect(scrollDropPose(0.2).scale).toBeLessThan(scrollDropPose(0.4).scale);
  });

  it('never jumps: a small change of scroll is a small change of the drop', () => {
    let previous = scrollDropPose(0.001);
    for (let progress = 0.002; progress <= 3; progress += 0.001) {
      const pose = scrollDropPose(progress);
      expect(Math.abs(pose.s - previous.s)).toBeLessThan(0.002);
      expect(Math.abs(pose.scale - previous.scale)).toBeLessThan(0.01);
      previous = pose;
    }
  });

  it('resists past the edge while the page has not counted, never past half of what is left', () => {
    const past = [1, 1.5, 2, 2.5, 3].map((progress) => scrollDropPose(progress).s);
    const steps = past.slice(1).map((s, index) => s - past[index]!);
    // It goes on, each equal step of scroll moving it less than the one before.
    for (let index = 0; index < steps.length; index += 1) {
      expect(steps[index]!).toBeGreaterThan(0);
      if (index > 0) expect(steps[index]!).toBeLessThan(steps[index - 1]!);
    }
    expect(scrollDropPose(50).s).toBeLessThan(travelShare + (1 - travelShare) * overshootShare);
  });

  it('is drawn on the path of the time-based fall: the same curve, from the same start', () => {
    const timings = dropTimings(FROM.y, TO.y);
    for (const k of [0, 0.25, 0.5, 0.75, 1]) {
      const timed = dropFrame(
        timings.formMs + timings.holdMs + k * timings.fallMs,
        timings,
        FROM,
        TO,
      );
      const point = dropPathPoint(k * k, FROM, TO);
      expect(point.x).toBeCloseTo(timed.x, 6);
      expect(point.y).toBeCloseTo(timed.y, 6);
    }
  });

  it('frames the drop: where it is, how big, not stretched while the finger holds it', () => {
    const frame = scrollDropFrame(scrollDropPose(0.75), FROM, TO, 1);
    const point = dropPathPoint(travelShare / 2, FROM, TO);
    expect(frame).toEqual({ x: point.x, y: point.y, scaleX: 1, scaleY: 1 });
    const forming = scrollDropFrame(scrollDropPose(formShare / 2), FROM, TO, 1);
    expect(forming.x).toBe(FROM.x);
    expect(forming.y).toBeCloseTo(FROM.y + FORM_SAG_POINTS / 2);
    // Half gone (its page will not count): half its size.
    const leaving = scrollDropFrame(scrollDropPose(1), FROM, TO, 0.5);
    expect(leaving.scaleX).toBeCloseTo(0.5);
    expect(leaving.scaleY).toBeCloseTo(0.5);
  });
});

describe('the speed of the drop under the finger', () => {
  it('follows the samples, smoothed, and keeps its value with no time between them', () => {
    const once = smoothedVelocity(0, 0.01, 16);
    expect(once).toBeGreaterThan(0);
    expect(once).toBeLessThan(0.01);
    let speed = 0;
    for (let frame = 0; frame < 60; frame += 1) speed = smoothedVelocity(speed, 0.01, 16);
    expect(speed).toBeCloseTo(0.01, 5);
    expect(smoothedVelocity(0.004, 0.02, 0)).toBe(0.004);
  });

  it('is forgotten when the scroll stopped: a drop that waited falls from rest', () => {
    expect(handoffVelocity(0.003, staleVelocityMs - 1)).toBe(0.003);
    expect(handoffVelocity(0.003, staleVelocityMs + 1)).toBe(0);
  });
});

describe('the hand-off: the page counted, gravity finishes the fall from where the drop is', () => {
  it('falls from rest with the existing gravity: the share left of the time-based fall', () => {
    const plan = planDropFinish(travelShare, 0, FALL_MS);
    expect(plan.durationMs).toBeCloseTo(FALL_MS * Math.sqrt(1 - travelShare), 6);
    expect(dropFinishAt(0, plan)).toEqual({ s: travelShare, velocity: 0 });
    expect(dropFinishAt(plan.durationMs, plan).s).toBeCloseTo(1, 9);
    // The gravity of the time-based fall: it lands at that fall's speed when dropped from the top.
    expect(dropFinishAt(FALL_MS, planDropFinish(0, 0, FALL_MS)).velocity).toBeCloseTo(
      LANDING_SPEED,
      9,
    );
  });

  it('leaves the finger at the speed the finger gave it, and lands sooner for it', () => {
    const speed = LANDING_SPEED / 2;
    const plan = planDropFinish(travelShare, speed, FALL_MS);
    expect(dropFinishAt(0, plan).velocity).toBeCloseTo(speed, 12);
    expect(plan.durationMs).toBeLessThan(planDropFinish(travelShare, 0, FALL_MS).durationMs);
    expect(dropFinishAt(plan.durationMs, plan).s).toBeCloseTo(1, 9);
  });

  it('only speeds up, so it never stops or goes back before the pill', () => {
    const plan = planDropFinish(0.45, LANDING_SPEED, FALL_MS);
    let previous = dropFinishAt(0, plan).s;
    for (let elapsed = 10; elapsed <= plan.durationMs; elapsed += 10) {
      const { s } = dropFinishAt(elapsed, plan);
      expect(s).toBeGreaterThan(previous);
      previous = s;
    }
    expect(dropFinishAt(plan.durationMs + 500, plan).s).toBe(1);
  });

  it('takes no more speed than a fling can sensibly give, and none backwards', () => {
    const fling = planDropFinish(travelShare, 1, FALL_MS);
    expect(fling.v0).toBeCloseTo(maxHandoffSpeedRatio * LANDING_SPEED, 12);
    expect(fling.durationMs).toBeGreaterThan(0);
    expect(planDropFinish(travelShare, -0.01, FALL_MS).v0).toBe(0);
    expect(planDropFinish(travelShare, Number.NaN, FALL_MS).v0).toBe(0);
  });

  it('lands at once when nothing is left of the fall', () => {
    expect(planDropFinish(1, 0, FALL_MS).durationMs).toBe(0);
    expect(dropFinishAt(0, planDropFinish(1, 0, FALL_MS)).s).toBe(1);
  });

  it('keeps the frame on the fall’s path, stretched with its speed and never past the cap', () => {
    const plan = planDropFinish(travelShare, 0, FALL_MS);
    const end = dropFinishAt(plan.durationMs, plan);
    const frame = scrollDropFrame(
      { s: end.s, scale: 1, opacity: 1, sag: FORM_SAG_POINTS },
      FROM,
      TO,
      1,
      end.velocity * (TO.y - FROM.y - FORM_SAG_POINTS),
    );
    expect(frame.x).toBeCloseTo(TO.x);
    expect(frame.y).toBeCloseTo(TO.y);
    expect(frame.scaleY).toBeGreaterThan(1);
    expect(frame.scaleY).toBeLessThanOrEqual(1 + READER_CONFIG.drop.maxStretch);
    expect(frame.scaleX).toBeCloseTo(1 / Math.sqrt(frame.scaleY));
  });
});

describe('which page waits for its drop: the next one to count when its end comes on screen', () => {
  const HEIGHT = 700;
  const rules: ReadingRules = { requiredSecondsOf: () => 10, flingScreensPerSecond: 1.5 };
  const READY: PageProgress = {
    creditedMs: 10_000,
    sawTop: true,
    sawBottom: false,
    counted: false,
  };
  const extents: SectionExtent[] = [
    { page: 10, top: 0, bottom: 1200 },
    { page: 11, top: 1200, bottom: 2400 },
  ];
  const viewport = { top: 400, height: HEIGHT };
  const isNew = () => true;
  const tracker = (pages: Record<number, PageProgress>) =>
    createReadingTracker(new Map(Object.entries(pages).map(([page, p]) => [Number(page), p])));

  it('is the page whose time is reached and whose top was seen, its end still below', () => {
    expect(nextDropPage(tracker({ 10: READY }), viewport, extents, rules, isNew)).toEqual({
      page: 10,
      end: 1200,
    });
  });

  it('is none for a page whose time is not reached, or whose top was never seen', () => {
    const early = { ...READY, creditedMs: 9_000 };
    expect(nextDropPage(tracker({ 10: early }), viewport, extents, rules, isNew)).toBeNull();
    const topUnseen = { ...READY, sawTop: false };
    expect(nextDropPage(tracker({ 10: topUnseen }), viewport, extents, rules, isNew)).toBeNull();
  });

  it('is none for a page that already counted, or that the khatma already holds (no drop)', () => {
    const counted = { ...READY, counted: true };
    expect(nextDropPage(tracker({ 10: counted }), viewport, extents, rules, isNew)).toBeNull();
    expect(nextDropPage(tracker({ 10: READY }), viewport, extents, rules, () => false)).toBeNull();
  });

  it('is none once the end was seen: that page counts by its time, with the drop of the moment', () => {
    const seen = { ...READY, sawBottom: true, creditedMs: 1000 };
    expect(nextDropPage(tracker({ 10: seen }), viewport, extents, rules, isNew)).toBeNull();
  });

  it('keeps a page flung past the edge while its end is still on screen, not once it left the top', () => {
    const passed = { top: 900, height: HEIGHT };
    expect(nextDropPage(tracker({ 10: READY }), passed, extents, rules, isNew)?.page).toBe(10);
    const gone = { top: 1300, height: HEIGHT };
    expect(nextDropPage(tracker({ 10: READY }), gone, extents, rules, isNew)).toBeNull();
  });

  it('is the nearest of two ready pages', () => {
    expect(
      nextDropPage(tracker({ 10: READY, 11: READY }), viewport, extents, rules, isNew)?.page,
    ).toBe(10);
  });

  it('agrees with the reading rule: the page waiting counts when its end comes on screen', () => {
    let reading = createReadingTracker();
    const page = { page: 10, top: 0, bottom: 1200 };
    const look = (now: number, top: number) =>
      observeReading(
        reading,
        { now, viewport: { top, height: HEIGHT }, extents: [page], isForeground: true },
        rules,
      );
    ({ tracker: reading } = look(0, 0));
    ({ tracker: reading } = look(11_000, 0));
    expect(nextDropPage(reading, { top: 0, height: HEIGHT }, [page], rules, isNew)?.page).toBe(10);
    // The end comes on screen at a reader's pace (half a screen in a second, no fling).
    const { counted } = look(12_000, 1200 - HEIGHT);
    expect(counted).toEqual([10]);
  });
});
