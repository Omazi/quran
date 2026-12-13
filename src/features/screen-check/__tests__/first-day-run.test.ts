/**
 * The crash hunt plays the first day as a finger would (D152): since D150 the first launch shows
 * no pages any more, the home tells the first day itself, and the hunt waited for a pager that was
 * never shown (`auto-run: start`, then nothing: INCOMPLETE). Played here against a stand-in of the
 * story that moves on as the real one does.
 */
import {
  runFirstDayScript,
  THREAD_SWEEPS,
  type FirstDayHandle,
  type FirstDayPhase,
} from '../first-day-run';

/** A story that answers as `use-first-day.tsx` does: the drop, the water and the lake take time. */
function fakeStory(options: {
  lakeAfterMs?: number;
  goalAfterMs?: number;
  never?: FirstDayPhase;
  /** What a hizb crossed costs: a frame of the simulator without a GPU. */
  moveCostMs?: number;
}) {
  let phase: FirstDayPhase = 'earth';
  let clock = 0;
  const calls: string[] = [];
  let lakeAt = Infinity;
  let goalAt = Infinity;
  const stuck = (next: FirstDayPhase) => options.never === next;
  const handle: FirstDayHandle = {
    phase: () => {
      if (phase === 'water' && clock >= lakeAt && !stuck('lake')) phase = 'lake';
      if (phase === 'drying' && clock >= goalAt && !stuck('goal')) phase = 'goal';
      return phase;
    },
    touchEarth: () => {
      calls.push('touch');
      if (phase === 'earth') {
        phase = 'water';
        lakeAt = clock + (options.lakeAfterMs ?? 5000);
      }
    },
    hold: (hizb) => {
      calls.push(`hold ${hizb}`);
      if (phase === 'lake') phase = 'growing';
    },
    move: (hizb) => {
      calls.push(`move ${hizb}`);
      clock += options.moveCostMs ?? 0;
    },
    release: () => {
      calls.push('release');
      if (phase === 'growing') {
        phase = 'drying';
        goalAt = clock + (options.goalAfterMs ?? 5000);
      }
    },
    chooseGoal: (goal) => calls.push(`goal ${goal}`),
    remindOff: () => calls.push('remind off'),
    finish: () => {
      calls.push('finish');
      if (phase === 'goal' && !stuck('done')) phase = 'done';
    },
  };
  return {
    handle,
    calls,
    sleep: async (ms: number) => {
      clock += ms;
    },
    now: () => clock,
  };
}

async function play(options: Parameters<typeof fakeStory>[0] = {}, withHandle = true) {
  const story = fakeStory(options);
  const lines: string[] = [];
  const result = await runFirstDayScript({
    waitForHandle: async <T>() => (withHandle ? (story.handle as T) : undefined),
    sleep: story.sleep,
    log: (line) => lines.push(line),
    now: story.now,
  });
  return { ...story, lines, result };
}

describe('the first day played by the crash hunt (D152)', () => {
  it('touches the earth, waits for the lake, sweeps the thread, lets go, sets the goal and creates the garden', async () => {
    const { calls, lines, result } = await play();
    expect(result).toBe('done');
    expect(calls[0]).toBe('touch');
    expect(calls).toContain('hold 1');
    // Back and forth along the whole thread, hizb by hizb, several times: the 3D works hardest
    // there (a new stage for every hizb crossed).
    const moves = calls.filter((call) => call.startsWith('move ')).map((c) => Number(c.slice(5)));
    expect(moves.filter((hizb) => hizb === 60)).toHaveLength(THREAD_SWEEPS);
    expect(moves.filter((hizb) => hizb === 1).length).toBeGreaterThanOrEqual(THREAD_SWEEPS - 1);
    expect(Math.max(...moves.slice(1).map((hizb, k) => Math.abs(hizb - (moves[k] ?? hizb))))).toBe(
      1,
    );
    // Then the finger leaves, the garden dries, the goal rises: no reminder (the system's alert
    // cannot be answered in the simulator), « Créer mon jardin ».
    const after = calls.slice(calls.indexOf('release'));
    expect(after).toEqual(['release', 'goal 3-months', 'remind off', 'finish']);
    // Its lines, for the report: the memory during the sweeps is read between these two.
    expect(lines.some((line) => line.startsWith('first-day: thread sweeps start'))).toBe(true);
    expect(lines.some((line) => line.startsWith('first-day: thread sweeps done'))).toBe(true);
    expect(lines.at(-1)).toMatch(/^first-day: done/);
  });

  it('says how long the lake took, as the simulator draws a frame in seconds', async () => {
    const { lines } = await play({ lakeAfterMs: 12_000 });
    const lake = lines.find((line) => line.startsWith('first-day: the lake is there'));
    expect(lake).toMatch(/after \d+ ms/);
  });

  it('hurries the sweeps when the simulator draws a frame in seconds, and still finishes', async () => {
    const { lines, result, calls } = await play({ moveCostMs: 2700 });
    expect(result).toBe('done');
    expect(lines.some((line) => line.startsWith('first-day: sweeps hurried'))).toBe(true);
    // Every sweep still reaches both ends of the thread, then the finger leaves at hizb 40.
    const moves = calls.filter((call) => call.startsWith('move ')).map((c) => Number(c.slice(5)));
    expect(moves.filter((hizb) => hizb === 60)).toHaveLength(THREAD_SWEEPS);
    expect(moves.at(-1)).toBe(40);
    expect(moves.length).toBeLessThan(60);
  });

  it('stops and says where when a moment never comes', async () => {
    const { lines, result, calls } = await play({ never: 'lake' });
    expect(result).toBe('stuck');
    expect(lines.at(-1)).toMatch(/^first-day: stuck at water/);
    expect(calls).not.toContain('hold 1');
  });

  it('says so when the home never tells the first day', async () => {
    const { lines, result } = await play({}, false);
    expect(result).toBe('absent');
    expect(lines.at(-1)).toMatch(/^first-day: no story/);
  });
});
