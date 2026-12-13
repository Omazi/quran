/**
 * CHECK BUILD ONLY (loaded through `door.ts`; a published bundle does not contain it). The iOS
 * check cannot touch the simulator's screen, so this makes the app do by itself what the owner's
 * two reports describe, through the code paths the fingers take:
 *
 *  1. plays the first day the home tells at the first launch (D150, D152: `first-day-run.ts`):
 *     touches the earth, waits for the lake, runs back and forth along the thread of time, lets
 *     go, sets the goal and presses « Créer mon jardin », through the story's own handlers;
 *  2. opens Réglages › Revoir la présentation and swipes through its eleven pages, then flicks
 *     them back and forth (`pagerDriver`: it calls the pager's own begin / move / end, on the UI
 *     thread, as the pan gesture does, with the real springs; the pager is vertical, so the
 *     swipes go up);
 *  3. fills the app with the demonstration, opens the demonstration friend's page, pinch-zooms and
 *     turns the 3D garden through its controller, presses "Encourager" and scrolls the page.
 *
 * What it does not do is make a touch: the native gesture recognisers are not exercised. Where
 * it is, step by step, goes to `auto-run-progress.txt` in the app's folder (progress-log.ts); the
 * check reads it, and the diagnostics' record, from the simulator afterwards.
 */

import { File, Paths } from 'expo-file-system';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useAnimatedReaction, useSharedValue, withTiming, Easing } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { picturesMounted } from '@/features/onboarding';
import { useAppStoreApi } from '@/store';
import type { PagerDrive } from '@/ui';

import {
  flickPlan,
  presentationStep,
  runFriendScript,
  swipePlan,
  waitWhileMoving,
  type PlannedSwipe,
} from './auto-run-script';
import { runFirstDayScript } from './first-day-run';
import { getHandle, openHandles, publishHandle, waitForHandle } from './handles';
import { ScreenCheckLauncher } from './launcher';
import type { CheckLaunch } from './parse';
import { createProgressLog } from './progress-log';

// The screens publish their handles from here on (handles.ts keeps nothing before this).
openHandles();

export const PROGRESS_FILE = 'auto-run-progress.txt';

const progressFile = () => new File(Paths.document, PROGRESS_FILE);
export const progress = createProgressLog({
  reset: () => {
    const file = progressFile();
    if (file.exists) file.delete();
    file.create();
  },
  append: (line) => progressFile().writeSync(line, { append: true }),
  now: Date.now,
});

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * D155: the presentation's swipes are waited for as long as they go on (the pager publishes how
 * far it is, `pager-progress`): it has stopped when nothing moved for this long. Its first page
 * draws its scene before the first swipe; a simulator frame takes seconds.
 */
const PAGER_STALL_MS = 3 * 60_000;

/** How far the automatic swipe is: a new key at each line it writes (D155). */
let pagerSteps = 0;
function pagerStep(): void {
  pagerSteps += 1;
}

/** The introduction's pictures mounted now (D66), for the progress lines. */
function census(): string {
  const { count, megabytes } = picturesMounted();
  return `${count} pictures mounted (~${megabytes} MB)`;
}

/** The first thing the app shows after the swipes: the demonstration friend, as the check opens it. */
const FRIEND_LAUNCH: CheckLaunch = {
  screen: 'friend',
  page: null,
  script: null,
  seedsDemo: true,
  seedsGardens: false,
  seedsDrought: false,
  seedHistory: null,
  autoSwipe: false,
  voiceProof: false,
};

/** The pager's driver: what `SwipePager` renders inside itself when it is given this. */
export function pagerDriver(drive: PagerDrive): ReactNode {
  return <AutoSwipe drive={drive} />;
}

function AutoSwipe({ drive }: { drive: PagerDrive }) {
  const fake = useSharedValue(0);
  const isDragging = useSharedValue(false);
  const latest = useRef(drive);
  useEffect(() => {
    latest.current = drive;
  });
  const hasStarted = useRef(false);

  // The finger's position, frame after frame, goes to the pager's own `move`.
  const { move } = drive;
  useAnimatedReaction(
    () => fake.get(),
    (translation) => {
      if (isDragging.get()) move(translation);
    },
  );

  useEffect(() => {
    if (hasStarted.current || drive.length <= 0) return;
    hasStarted.current = true;
    let isCancelled = false;
    /** One swipe through the pager's own handlers, as a finger: `direction` 1 forwards, -1 back. */
    const swipe = async (direction: 1 | -1, dragMs: number) => {
      const { length, isRightToLeft } = latest.current;
      // Forwards: to the left in a left-to-right interface, or upwards on a vertical pager, as
      // a finger turns the page. Past half a page, so that the page turns even if a slow frame
      // of the simulator counts as a rest before the lift (the first launch's pager then drops
      // the release speed, as for a finger that stopped).
      const reach = direction * (isRightToLeft ? 1 : -1) * 0.55 * length;
      const velocity = reach / (dragMs / 1000);
      // The pager's handlers as it is now (they hold its owner's latest answer), not as it was
      // when the run started.
      const { begin, move: moveTo, end } = latest.current;
      // One finger: the next swipe waits for this one to lift (the plan's pause counts from the
      // end of the last swipe). A slow simulator otherwise overlapped two drags, the end of the
      // first one ending the second.
      let lifted = () => {};
      const hasLifted = new Promise<void>((resolve) => {
        lifted = resolve;
      });
      scheduleOnUI(
        (
          beginDrag: () => void,
          moveDrag: (translation: number) => void,
          endDrag: (v: number, c: boolean) => void,
        ) => {
          'worklet';
          beginDrag();
          fake.set(0);
          isDragging.set(true);
          fake.set(
            withTiming(reach, { duration: dragMs, easing: Easing.linear }, (): void => {
              'worklet';
              isDragging.set(false);
              // On the device, the reaction above runs after this callback and never sees the
              // last value: a finger's last move always reaches the pages before it lifts, so
              // this one does too. Without it, a simulator drawing slow frames (the friends and
              // recognition pages) delivered little or no travel and a "rest", and no page turned.
              moveDrag(reach);
              endDrag(velocity, false);
              scheduleOnRN(lifted);
            }),
          );
        },
        begin,
        moveTo,
        end,
      );
      await hasLifted;
    };
    const run = async () => {
      const plan: PlannedSwipe[] = swipePlan(drive.pageCount);
      pagerStep();
      progress.line(`pager: ${plan.length} swipes planned over ${drive.pageCount} pages`);
      await sleep(4000); // the first page is drawn and its scene loaded
      for (const [index, planned] of plan.entries()) {
        if (isCancelled) return;
        await sleep(planned.pauseMs);
        progress.line(
          `pager: swipe ${index + 1}/${plan.length} from page ${latest.current.page + 1}`,
        );
        await swipe(1, planned.dragMs);
        pagerStep();
      }
      await sleep(2500); // the last spring settles
      progress.line(`pager: done, page ${latest.current.page + 1} of ${drive.pageCount} shown`);
      // The owner flicking back and forth (D66): the memory sampled from the Mac during these
      // lines is the report's "fast flicks" peak (tools/ci/crash-report.py).
      const flicks = flickPlan();
      progress.line(
        `pager: flicks start (${flicks.length} back and forth, ${flicks[0]?.pauseMs ?? 0} ms apart), ${census()}`,
      );
      for (const [index, flick] of flicks.entries()) {
        if (isCancelled) return;
        await sleep(flick.pauseMs);
        await swipe(flick.direction, flick.dragMs);
        pagerStep();
        if ((index + 1) % 5 === 0) {
          progress.line(
            `pager: flick ${index + 1}/${flicks.length}, page ${latest.current.page + 1}, ${census()}`,
          );
        }
      }
      await sleep(2500);
      progress.line(`pager: flicks done, page ${latest.current.page + 1}, ${census()}`);
      publishHandle('pager-done', true);
    };
    void run();
    return () => {
      isCancelled = true;
    };
    // One run, started when the pager knows its size.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drive.length]);
  return null;
}

/**
 * Mounted once at the root: plays the first day, opens the presentation again from Réglages and
 * waits for its swipes to end, then fills the app and opens the friend's page (the check's
 * launcher does it, as for the friend picture), then runs the script on it.
 */
export function ScreenCheckAutoRun() {
  const [isFriendOpen, setFriendOpen] = useState(false);
  // Whether the introduction is finished, read when the first day is over (D155).
  const store = useAppStoreApi();
  useEffect(() => {
    let isCancelled = false;
    const run = async () => {
      progress.reset();
      progress.line('auto-run: start');
      // The first launch: the home tells the first day (D150); a finger plays it (D152), a
      // hurried one when a moment drags (D155).
      const firstDay = await runFirstDayScript({
        waitForHandle: (name, timeoutMs) => waitForHandle(name, timeoutMs, 500),
        sleep,
        log: progress.line,
      });
      if (isCancelled) return;
      progress.line(`auto-run: first day ${firstDay}`);
      // The eleven pages are Réglages › Revoir la présentation's since D150: opened as its row
      // does, once the introduction is finished (D155: before, the route goes back home).
      const step = presentationStep(store.getState().settings.onboardingCompleted);
      if (step.opens) {
        progress.line('auto-run: opening Réglages › Revoir la présentation');
        router.push('/onboarding');
        const swiped = await waitWhileMoving({
          isDone: () => getHandle('pager-done') !== undefined,
          progress: () => String(pagerSteps),
          stallMs: PAGER_STALL_MS,
          now: Date.now,
          sleep,
        });
        if (isCancelled) return;
        if (!swiped.done) {
          progress.line(
            `auto-run: the swipes stopped (${pagerSteps === 0 ? 'the pages never opened' : `${pagerSteps} steps made`}, nothing more for ${Math.round(PAGER_STALL_MS / 1000)} s)`,
          );
        }
      } else {
        progress.line(step.line);
      }
      progress.line('auto-run: opening the demonstration friend page');
      setFriendOpen(true);
      await runFriendScript({
        waitForHandle: (name, timeoutMs) => waitForHandle(name, timeoutMs, 500),
        sleep,
        log: progress.line,
      });
      progress.line(
        `auto-run: DONE (handles: ${getHandle('friend-page') === undefined ? 'gone' : 'kept'})`,
      );
    };
    void run();
    return () => {
      isCancelled = true;
    };
    // One run, at the launch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return isFriendOpen ? <ScreenCheckLauncher launch={FRIEND_LAUNCH} /> : null;
}
