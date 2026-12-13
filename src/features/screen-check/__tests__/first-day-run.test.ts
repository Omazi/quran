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
  /** D155: the drought never reaches its goal by itself (its days stop); « Passer » still works. */
  droughtStops?: boolean;
  /** D155: how long one day of the drought takes to pass (the simulator: seconds a day). */
  dayMs?: number;
}) {
  let phase: FirstDayPhase = 'earth';
  let clock = 0;
  const calls: string[] = [];
  let lakeAt = Infinity;
  let goalAt = Infinity;
  let dryingSince = 0;
  const stuck = (next: FirstDayPhase) => options.never === next;
  const daysNow = () => {
    if (phase !== 'drying') return 0;
    const days = Math.floor((clock - dryingSince) / (options.dayMs ?? 500));
    return options.droughtStops === true ? Math.min(days, 3) : Math.min(days, 9);
  };
  const handle: FirstDayHandle = {
    phase: () => {
      if (phase === 'water' && clock >= lakeAt && !stuck('lake')) phase = 'lake';
      if (phase === 'drying' && clock >= goalAt && !stuck('goal') && options.droughtStops !== true)
        phase = 'goal';
      return phase;
    },
    progress: () => `${handle.phase()}:${daysNow()}`,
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
        dryingSince = clock;
        goalAt = clock + (options.goalAfterMs ?? 5000);
      }
    },
    skip: () => {
      calls.push('skip');
      const beforeGoal = ['earth', 'drop', 'water', 'flood', 'lake', 'growing', 'drying'];
      if (beforeGoal.includes(phase) && !stuck('goal')) phase = 'goal';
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

  it('a lake that never comes: « Passer » as a hurried reader, and the garden is made all the same', async () => {
    const { lines, result, calls } = await play({ never: 'lake' });
    expect(result).toBe('done');
    expect(lines.some((line) => line.startsWith('first-day: stuck at water'))).toBe(true);
    expect(lines).toContain('first-day: the lake drags, « Passer » as a hurried reader would');
    expect(calls).not.toContain('hold 1');
    expect(calls.slice(calls.indexOf('skip'))).toEqual([
      'skip',
      'goal 3-months',
      'remind off',
      'finish',
    ]);
  });

  it('stops and says where when even « Passer » does not bring the goal', async () => {
    const { lines, result } = await play({ never: 'goal' });
    expect(result).toBe('stuck');
    expect(lines.at(-1)).toMatch(/^first-day: stuck at drying/);
  });

  it('says so when the home never tells the first day', async () => {
    const { lines, result } = await play({}, false);
    expect(result).toBe('absent');
    expect(lines.at(-1)).toMatch(/^first-day: no story/);
  });
});

describe('the drought, waited for by what it does and not by a clock (D155)', () => {
  it('waits as long as its days go by, however slowly the simulator draws them', async () => {
    // Nine days at 14 s each, then the time to read: longer than the fixed 120 s of before.
    const { calls, lines, result } = await play({ goalAfterMs: 140_000, dayMs: 14_000 });
    expect(result).toBe('done');
    expect(calls).not.toContain('skip');
    expect(lines.some((line) => line.startsWith('first-day: the goal is there'))).toBe(true);
  });

  it('presses « Passer » when the drought stops moving, as a hurried reader would', async () => {
    const { calls, lines, result } = await play({ droughtStops: true });
    expect(result).toBe('done');
    expect(lines.some((line) => /drought.*« Passer »/.test(line))).toBe(true);
    expect(calls.slice(calls.indexOf('release'))).toEqual([
      'release',
      'skip',
      'goal 3-months',
      'remind off',
      'finish',
    ]);
  });

  it('does not wait for ever on a drought that moves too slowly: « Passer » after its budget', async () => {
    const { calls, result } = await play({ goalAfterMs: 600_000, dayMs: 30_000 });
    expect(result).toBe('done');
    expect(calls).toContain('skip');
  });
});
