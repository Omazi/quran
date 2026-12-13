import { createProgressLog } from '../progress-log';
import {
  flickPlan,
  presentationStep,
  runFriendScript,
  swipePlan,
  waitWhileMoving,
  type FriendScriptDependencies,
} from '../auto-run-script';

describe('the plan of the automatic swipe through the introduction', () => {
  it('turns every page once, first at a calm pace, then fast enough to catch a page still sliding', () => {
    const plan = swipePlan(16);
    expect(plan).toHaveLength(15);
    expect(plan[0]?.pauseMs).toBeGreaterThanOrEqual(1000);
    // A spring settles in about 520 ms: the fast swipes come before it ends.
    expect(plan.at(-1)?.pauseMs).toBeLessThan(520);
    expect(plan.every((swipe) => swipe.pauseMs > 0 && swipe.dragMs > 0)).toBe(true);
  });

  it('has nothing to swipe in a flow of one page', () => {
    expect(swipePlan(1)).toEqual([]);
  });

  it('lets each of the four pages of the first launch come to rest before the next (D113)', () => {
    const plan = swipePlan(4);
    expect(plan).toHaveLength(3);
    // Page 2 grows alone for 2.2 s, steps back and shows the six gardens to come (about 3.6 s in
    // all): the hunt rests there, where the heaviest pictures of the presentation are mounted.
    expect(plan[1]?.pauseMs).toBeGreaterThanOrEqual(3600);
    expect(plan[0]?.pauseMs).toBeGreaterThanOrEqual(3600);
    // The last swipe still catches a page sliding.
    expect(plan.at(-1)?.pauseMs).toBeLessThan(520);
  });
});

describe('the fast flicks after the walk (D66)', () => {
  it('flicks 30 times back and forth, 0.45 s apart: two pages back, one forwards', () => {
    const plan = flickPlan();
    expect(plan).toHaveLength(30);
    expect(plan.slice(0, 6).map((flick) => flick.direction)).toEqual([-1, -1, 1, -1, -1, 1]);
    // Faster than the release spring settles (520 ms), as the owner's 0.4 to 0.6 s.
    expect(plan.every((flick) => flick.pauseMs >= 400 && flick.pauseMs < 520)).toBe(true);
    // Net: ten pages back, the whole flow walked from its last page to its first.
    expect(plan.reduce((sum, flick) => sum + flick.direction, 0)).toBe(-10);
  });
});

describe('the progress log', () => {
  it('writes one line per step, with the time, and is emptied first', () => {
    const lines: string[] = [];
    let time = Date.parse('2026-11-25T18:00:00.000Z');
    const log = createProgressLog({
      reset: () => {
        lines.length = 0;
      },
      append: (line) => lines.push(line),
      now: () => (time += 1000),
    });
    log.reset();
    log.line('pager: swipe 1/15');
    log.line('pager: swipe 2/15');
    expect(lines).toEqual([
      '2026-11-25T18:00:01.000Z pager: swipe 1/15\n',
      '2026-11-25T18:00:02.000Z pager: swipe 2/15\n',
    ]);
  });

  it('never throws, even when the file cannot be written', () => {
    const log = createProgressLog({
      reset: () => {
        throw new Error('no');
      },
      append: () => {
        throw new Error('no');
      },
      now: () => 0,
    });
    expect(() => {
      log.reset();
      log.line('x');
    }).not.toThrow();
  });
});

describe('the script on the demonstration friend page', () => {
  function makeDeps() {
    const calls: string[] = [];
    const controller = {
      dragStart: () => calls.push('dragStart'),
      dragMove: () => calls.push('dragMove'),
      dragEnd: () => calls.push('dragEnd'),
      pinchStart: () => calls.push('pinchStart'),
      pinchMove: (scale: number) => calls.push(`pinchMove ${scale.toFixed(2)}`),
      pinchEnd: () => calls.push('pinchEnd'),
      doubleTap: () => calls.push('doubleTap'),
    };
    const page = {
      encourage: () => calls.push('encourage'),
      scrollTo: (y: number) => calls.push(`scrollTo ${y}`),
    };
    const logged: string[] = [];
    const deps: FriendScriptDependencies = {
      waitForHandle: async (name: string) =>
        (name === 'garden-controller' ? controller : page) as never,
      sleep: async () => {},
      log: (line) => logged.push(line),
    };
    return { calls, logged, deps };
  }

  it('zooms, turns, presses Encourager and scrolls, in that order, and says it is done', async () => {
    const { calls, logged, deps } = makeDeps();
    await runFriendScript(deps);
    const first = (name: string) => calls.findIndex((call) => call.startsWith(name));
    expect(first('pinchStart')).toBeGreaterThanOrEqual(0);
    expect(first('pinchStart')).toBeLessThan(first('encourage'));
    expect(first('dragStart')).toBeLessThan(first('encourage'));
    expect(first('encourage')).toBeLessThan(first('scrollTo'));
    expect(calls.filter((call) => call === 'pinchEnd').length).toBeGreaterThanOrEqual(2);
    expect(calls).toContain('doubleTap');
    // The zoom really goes in and out.
    const scales = calls
      .filter((c) => c.startsWith('pinchMove'))
      .map((c) => Number(c.split(' ')[1]));
    expect(Math.max(...scales)).toBeGreaterThan(1.5);
    expect(Math.min(...scales)).toBeLessThan(1);
    expect(logged.at(-1)).toBe('friend: done');
  });

  it('logs its way through a pinch with the time spent, to tell a slow frame from a hang (CI, 2 December 2026)', async () => {
    const { logged, deps } = makeDeps();
    let clock = 1000;
    await runFriendScript({
      ...deps,
      sleep: async (ms: number) => {
        clock += ms;
      },
      now: () => clock,
    });
    const pinchIn = logged.filter((line) => line.startsWith('friend: pinch in, frame'));
    expect(pinchIn.map((line) => line.split(',')[1]?.trim().split(' ')[1])).toEqual([
      '10/40',
      '20/40',
      '30/40',
      '40/40',
    ]);
    expect(pinchIn[0]).toMatch(/after \d+ ms$/);
    expect(logged).toContain('friend: pinch in, released');
  });

  it('hurries a pinch to its end when the simulator draws a frame in seconds (CI, 3 December 2026)', async () => {
    const { calls, logged, deps } = makeDeps();
    let clock = 0;
    await runFriendScript({
      ...deps,
      // Each frame costs 12 s, as the simulator's software GPU did on a friend's close-up.
      sleep: async (ms: number) => {
        clock += ms < 100 ? 12_000 : ms;
      },
      now: () => clock,
    });
    const firstPinch = calls.slice(0, calls.indexOf('pinchEnd'));
    const moves = firstPinch.filter((call) => call.startsWith('pinchMove'));
    expect(moves.length).toBeLessThan(10);
    expect(Number(moves.at(-1)?.split(' ')[1])).toBeCloseTo(2.6, 1);
    expect(logged.some((line) => line.includes('pinch in, hurried'))).toBe(true);
    expect(logged.at(-1)).toBe('friend: done');
  });

  it('hurries the drag too when the simulator draws a frame in seconds, and reaches the end', async () => {
    const { calls, logged, deps } = makeDeps();
    let clock = 0;
    await runFriendScript({
      ...deps,
      sleep: async (ms: number) => {
        clock += ms < 100 ? 12_000 : ms;
      },
      now: () => clock,
    });
    const drag = calls.slice(calls.indexOf('dragStart'), calls.indexOf('dragEnd'));
    expect(drag.filter((call) => call === 'dragMove').length).toBeLessThan(10);
    expect(logged.some((line) => line.includes('drag to turn, hurried'))).toBe(true);
    expect(calls).toContain('encourage');
    expect(logged.at(-1)).toBe('friend: done');
  });

  it('goes on, and says so, when the garden or the page never shows up', async () => {
    const { logged, deps } = makeDeps();
    await runFriendScript({ ...deps, waitForHandle: async () => undefined });
    expect(logged.some((line) => line.includes('no garden controller'))).toBe(true);
    expect(logged.some((line) => line.includes('no friend page'))).toBe(true);
    expect(logged.at(-1)).toBe('friend: done');
  });

  it('notes an error thrown by a step and carries on with the next one', async () => {
    const { calls, logged, deps } = makeDeps();
    const failing = {
      ...(await deps.waitForHandle<Record<string, () => void>>('garden-controller', 1)),
      pinchStart: () => {
        throw new Error('boom');
      },
    };
    await runFriendScript({
      ...deps,
      waitForHandle: async (name: string) =>
        (name === 'garden-controller'
          ? failing
          : await makeDeps().deps.waitForHandle(name, 1)) as never,
    });
    expect(logged.some((line) => line.includes('error') && line.includes('boom'))).toBe(true);
    expect(calls).toBeDefined();
    expect(logged.at(-1)).toBe('friend: done');
  });
});

describe('the presentation after the first day (D155)', () => {
  it('opens Réglages › Revoir la présentation only once the introduction is finished', () => {
    expect(presentationStep(true)).toEqual({ opens: true });
    // Unfinished, the route sends a first launch back to the home (onboarding/index.tsx): the
    // pager never mounts, and the hunt of ecdfba8a waited 15 minutes for it.
    expect(presentationStep(false)).toEqual({
      opens: false,
      line: expect.stringMatching(/^auto-run: the introduction is not finished/),
    });
  });
});

describe('waiting while something moves (D155, condition-based-waiting)', () => {
  function clock() {
    let time = 0;
    return {
      now: () => time,
      sleep: async (ms: number) => {
        time += ms;
      },
    };
  }

  it('waits as long as it moves, however long that is', async () => {
    const { now, sleep } = clock();
    const result = await waitWhileMoving({
      isDone: () => now() >= 30 * 60_000,
      // A new swipe every 20 s, for half an hour.
      progress: () => String(Math.floor(now() / 20_000)),
      stallMs: 60_000,
      now,
      sleep,
    });
    expect(result).toEqual({ done: true, waitedMs: 30 * 60_000 });
  });

  it('gives up once nothing has moved for its stall time, and says how long it waited', async () => {
    const { now, sleep } = clock();
    const result = await waitWhileMoving({
      isDone: () => false,
      progress: () => (now() < 10_000 ? String(now()) : 'still'),
      stallMs: 60_000,
      now,
      sleep,
    });
    expect(result.done).toBe(false);
    expect(result.waitedMs).toBeGreaterThan(70_000);
    expect(result.waitedMs).toBeLessThan(72_000);
  });
});
