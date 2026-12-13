/**
 * CHECK BUILD ONLY. The first day played by the crash hunt as a finger would (D152): since D150 a
 * first launch shows no pages, the home tells the first day itself (`src/features/first-day`).
 * The run touches the earth, waits for the water and the lake, runs back and forth along the
 * thread of time several times, hizb by hizb and fast (each hizb crossed is a new stage for the
 * 3D garden: where it works hardest), lets go, waits for the drought and the goal, and presses
 * « Créer mon jardin ». It goes through the story's own handlers, the ones the gestures call
 * (`publishFirstDayHandle`): no native touch is made. Pure: what it waits with, sleeps with and
 * writes to is given, so a test can run it.
 *
 * D155: its waits follow the story, not a clock (skill `systematic-debugging`,
 * `condition-based-waiting.md`). The crash report of `ecdfba8a` stopped at « stuck at drying »
 * after 130 s: on the simulator a frame holds the JavaScript thread about 3 s (the GL wait, D52),
 * and each of the drought's nine days is a React round and a new garden stage, so its 5 s on a
 * phone take minutes there. So it waits as long as the story moves (its phase, its days), and
 * when a moment stops moving, or takes longer than a person in a hurry would wait, it does what
 * that person does: « Passer », to the goal, then « Créer mon jardin ». And says so.
 */

import type { GoalKind } from '@/domain/goal-plan/types';

/** The story's phases, as `src/features/first-day/story.ts` names them. */
export type FirstDayPhase =
  | 'earth'
  | 'drop'
  | 'water'
  | 'flood'
  | 'lake'
  | 'growing'
  | 'drying'
  | 'goal'
  | 'leaving'
  | 'done';

/** What the home telling the first day leaves for the check (`use-first-day.tsx`). */
export interface FirstDayHandle {
  phase(): FirstDayPhase;
  /** D155: where the story is, as a key that changes whenever it moves (its phase, its days). */
  progress?(): string;
  /** D155: « Passer », the button the story shows before the goal. */
  skip(): void;
  /** « Touche la terre. » */
  touchEarth(): void;
  /** The finger on the thread of time, as its pan gesture tells the story. */
  hold(hizb: number): void;
  move(hizb: number): void;
  release(): void;
  /** The goal's sheet. */
  chooseGoal(goal: GoalKind): void;
  remindOff(): void;
  finish(): void;
}

export interface FirstDayScriptDependencies {
  waitForHandle: <T>(name: string, timeoutMs: number) => Promise<T | undefined>;
  sleep: (ms: number) => Promise<void>;
  log: (line: string) => void;
  now?: () => number;
}

export const FIRST_DAY_HANDLE = 'first-day';
/** Back and forth along the whole thread this many times. */
export const THREAD_SWEEPS = 4;
/** One hizb crossed per screen frame: a fast finger (60 hizb in a second). */
const HIZB_MS = 16;
const HIZB_COUNT = 60;
/** Where the finger leaves the thread (the check's own drought is photographed at hizb 40). */
const LET_GO_AT = 40;
/**
 * On a phone the sweeps take about 8 s. The simulator of the check has no GPU (a frame waits about
 * 2.7 s, crash report of 13 December 2026): past this budget the finger jumps to where it was
 * going, so the hunt still reaches the presentation and the friend's garden.
 */
const SWEEP_BUDGET_MS = 60_000;
const STORY_WAIT_MS = 120_000;
/**
 * D155: a moment that has not moved for this long has stopped (on the simulator a step of the
 * story takes a few frames of about 3 s each).
 */
const STALL_MS = 60_000;
/**
 * D155: how long a person in a hurry waits for a moment before « Passer »: the drop, the water
 * and the lake (45 s on the simulator of `ecdfba8a`); the drought's nine days and their reading.
 */
const HURRY_AFTER_MS = { lake: 150_000, drought: 150_000, goal: 60_000 } as const;
const POLL_MS = 250;
/** The sheet rises, the person reads it. */
const READ_GOAL_MS = 2000;
const CHOICE_MS = 800;

export type FirstDayResult = 'done' | 'stuck' | 'absent';

export async function runFirstDayScript({
  waitForHandle,
  sleep,
  log,
  now = Date.now,
}: FirstDayScriptDependencies): Promise<FirstDayResult> {
  const story = await waitForHandle<FirstDayHandle>(FIRST_DAY_HANDLE, STORY_WAIT_MS);
  if (story === undefined) {
    log('first-day: no story (the home did not tell the first day)');
    return 'absent';
  }
  const progressOf = () => story.progress?.() ?? story.phase();
  /**
   * Waits for one of `phases` as long as the story moves; `false` when it stopped moving for
   * `STALL_MS`, or when `hurryMs` went by (a person in a hurry would not wait longer).
   */
  const reach = async (phases: readonly FirstDayPhase[], what: string, hurryMs: number) => {
    const started = now();
    let last = progressOf();
    let movedAt = started;
    while (!phases.includes(story.phase())) {
      const at = now();
      const progress = progressOf();
      if (progress !== last) {
        last = progress;
        movedAt = at;
      }
      if (at - movedAt > STALL_MS || at - started > hurryMs) {
        const why = at - movedAt > STALL_MS ? 'stopped moving' : 'too slow';
        log(
          `first-day: stuck at ${story.phase()} (${progress}, ${why} after ${Math.round(at - started)} ms), waiting for ${what}`,
        );
        return false;
      }
      await sleep(POLL_MS);
    }
    log(`first-day: ${what} after ${Math.round(now() - started)} ms`);
    return true;
  };
  /** A moment drags: « Passer », as a person in a hurry, then the goal. */
  const hurry = async (moment: string) => {
    log(`first-day: the ${moment} drags, « Passer » as a hurried reader would`);
    story.skip();
    return reach(['goal'], 'the goal is there', HURRY_AFTER_MS.goal);
  };

  if (!(await reach(['earth'], 'the bare earth is there', STORY_WAIT_MS))) return 'stuck';
  story.touchEarth();
  log('first-day: touched the earth');
  if (await reach(['lake'], 'the lake is there', HURRY_AFTER_MS.lake)) {
    await sweepThread(story, { sleep, log, now });
    if (!(await reach(['goal'], 'the goal is there', HURRY_AFTER_MS.drought))) {
      if (!(await hurry('drought'))) return 'stuck';
    }
  } else if (!(await hurry('lake'))) return 'stuck';

  await sleep(READ_GOAL_MS);
  // The default pace, and no reminder: with one, the system's alert follows « Créer mon jardin »
  // (D113), and nobody can answer it in the simulator.
  story.chooseGoal('3-months');
  story.remindOff();
  // A finger takes this long from the menu to the button: the sheet has shown the new choice.
  await sleep(CHOICE_MS);
  story.finish();
  log('first-day: pressed « Créer mon jardin »');
  if (!(await reach(['leaving', 'done'], 'the sheet goes down', STALL_MS))) return 'stuck';
  if (!(await reach(['done'], 'the home is there', STALL_MS))) return 'stuck';
  log('first-day: done');
  return 'done';
}

/** Back and forth along the thread of time, then the finger leaves at `LET_GO_AT`. */
async function sweepThread(
  story: FirstDayHandle,
  { sleep, log, now }: Required<Omit<FirstDayScriptDependencies, 'waitForHandle'>>,
): Promise<void> {
  const sweepsStarted = now();
  log(`first-day: thread sweeps start (${THREAD_SWEEPS} back and forth, ${HIZB_MS} ms a hizb)`);
  story.hold(1);
  let hizb = 1;
  let hasHurried = false;
  const glide = async (to: number) => {
    const step = to > hizb ? 1 : -1;
    while (hizb !== to) {
      if (now() - sweepsStarted > SWEEP_BUDGET_MS) {
        if (!hasHurried)
          log(
            `first-day: sweeps hurried at hizb ${hizb} (${Math.round(now() - sweepsStarted)} ms)`,
          );
        hasHurried = true;
        hizb = to;
      } else hizb += step;
      story.move(hizb);
      await sleep(HIZB_MS);
    }
  };
  for (let sweep = 1; sweep <= THREAD_SWEEPS; sweep += 1) {
    await glide(HIZB_COUNT);
    await glide(sweep === THREAD_SWEEPS ? LET_GO_AT : 1);
    log(`first-day: sweep ${sweep}/${THREAD_SWEEPS} after ${Math.round(now() - sweepsStarted)} ms`);
  }
  story.release();
  log(`first-day: thread sweeps done, let go at hizb ${hizb}`);
}
