/**
 * The clock the check gives the home garden to photograph a moment (D117): the garden's own
 * time, which the check can stop at a chosen instant. Everything the garden moves is counted on
 * it (the camera's glide, the growth, the wave of light, the life), so a clock that stands still
 * is a garden that stands still at that instant, drawn again and again the same.
 */
import { createHeldClock } from '../held-clock';

function realTime() {
  let now = 1000;
  const waiting = new Map<number, (time: number) => void>();
  let next = 1;
  return {
    base: {
      now: () => now,
      request: (callback: (time: number) => void) => {
        waiting.set(next, callback);
        next += 1;
        return next - 1;
      },
      cancel: (id: number) => {
        waiting.delete(id);
      },
    },
    pass(ms: number) {
      now += ms;
      const due = [...waiting.values()];
      waiting.clear();
      for (const callback of due) callback(now);
    },
    waiting: () => waiting.size,
  };
}

describe('createHeldClock', () => {
  it('runs with the real time until it is asked to stop', () => {
    const time = realTime();
    const clock = createHeldClock(time.base);
    const start = clock.frames.now();
    time.pass(250);
    expect(clock.frames.now() - start).toBe(250);
    expect(clock.isHeld()).toBe(false);
  });

  it('stops at the instant asked, not before, and stays there', () => {
    const time = realTime();
    const clock = createHeldClock(time.base);
    const start = clock.frames.now();
    clock.holdAfter(650);
    time.pass(600);
    expect(clock.frames.now() - start).toBe(600);
    expect(clock.isHeld()).toBe(false);
    time.pass(100);
    expect(clock.frames.now() - start).toBe(650);
    expect(clock.isHeld()).toBe(true);
    time.pass(5000);
    expect(clock.frames.now() - start).toBe(650);
  });

  it('gives its own time to the frames it runs, and keeps running them while it is held', () => {
    const time = realTime();
    const clock = createHeldClock(time.base);
    const start = clock.frames.now();
    clock.holdAfter(100);
    const seen: number[] = [];
    const loop = (at: number) => {
      seen.push(at - start);
      clock.frames.request(loop);
    };
    clock.frames.request(loop);
    time.pass(60);
    time.pass(60);
    time.pass(60);
    // The frames go on (the garden is drawn again), at the instant held.
    expect(seen).toEqual([60, 100, 100]);
  });

  it('cancels a frame asked', () => {
    const time = realTime();
    const clock = createHeldClock(time.base);
    const callback = jest.fn();
    clock.frames.cancel(clock.frames.request(callback));
    time.pass(16);
    expect(callback).not.toHaveBeenCalled();
    expect(time.waiting()).toBe(0);
  });
});
