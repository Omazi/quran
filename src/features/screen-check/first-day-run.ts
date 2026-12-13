/**
 * CHECK BUILD ONLY. The first day played by the crash hunt as a finger would (D152): since D150 a
 * first launch shows no pages, the home tells the first day itself (`src/features/first-day`).
 * The run touches the earth, waits for the water and the lake, runs back and forth along the
 * thread of time several times, hizb by hizb and fast (each hizb crossed is a new stage for the
 * 3D garden: where it works hardest), lets go, waits for the drought and the goal, and presses
 * « Créer mon jardin ». It goes through the story's own handlers, the ones the gestures call
 * (`publishFirstDayHandle`): no native touch is made. Pure: what it waits with, sleeps with and
 * writes to is given, so a test can run it.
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
/** The drop, the water and the lake; a frame takes seconds on the simulator. */
const MOMENT_WAIT_MS = 120_000;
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
  /** Waits for one of `phases`; false (and a line) when it does not come. */
  const reach = async (phases: readonly FirstDayPhase[], what: string) => {
    const started = now();
    while (!phases.includes(story.phase())) {
      if (now() - started > MOMENT_WAIT_MS) {
        log(`first-day: stuck at ${story.phase()}, waiting for ${what}`);
        return false;
      }
      await sleep(POLL_MS);
    }
    log(`first-day: ${what} after ${Math.round(now() - started)} ms`);
    return true;
  };

  if (!(await reach(['earth'], 'the bare earth is there'))) return 'stuck';
  story.touchEarth();
  log('first-day: touched the earth');
  if (!(await reach(['lake'], 'the lake is there'))) return 'stuck';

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

  if (!(await reach(['goal'], 'the goal is there'))) return 'stuck';
  await sleep(READ_GOAL_MS);
  // The default pace, and no reminder: with one, the system's alert follows « Créer mon jardin »
  // (D113), and nobody can answer it in the simulator.
  story.chooseGoal('3-months');
  story.remindOff();
  // A finger takes this long from the menu to the button: the sheet has shown the new choice.
  await sleep(CHOICE_MS);
  story.finish();
  log('first-day: pressed « Créer mon jardin »');
  if (!(await reach(['leaving', 'done'], 'the sheet goes down'))) return 'stuck';
  if (!(await reach(['done'], 'the home is there'))) return 'stuck';
  log('first-day: done');
  return 'done';
}
