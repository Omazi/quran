/**
 * CHECK BUILD ONLY. What the automatic run does, as plain functions of what they are given, so
 * that a test can run them: the plan of the swipe through the introduction, and the script on the
 * demonstration friend page (the path of the owner's second report: pinch-zoom the garden, press
 * "Encourager", scroll).
 */

export interface PlannedSwipe {
  /** The wait before the swipe, from the end of the last one. */
  pauseMs: number;
  /** How long the finger takes to cross. */
  dragMs: number;
}

/** The pace at which the first swipes go, and then the fast one that catches a page still sliding. */
const CALM_PAUSE_MS = 1300;
const FAST_PAUSE_MS = 380;
const DRAG_MS = 240;
/** A flow this short is the first launch's (D113): each page is let rest, the last swipe fast. */
const SHORT_FLOW_PAGES = 4;
/** Page 2 of the four: 2.2 s of growth, 0.5 s of step back, the gardens to come (1.35 s). */
const REST_PAUSE_MS = 4000;

/**
 * One swipe per page change. The first half is calm, as a person who reads; the second half comes
 * faster than the release spring settles (520 ms), so each swipe catches the pages still sliding.
 */
export function swipePlan(pageCount: number): PlannedSwipe[] {
  const swipes = Math.max(0, pageCount - 1);
  // The four pages of the first launch (D113) each come to rest: page 2 grows alone for 2.2 s,
  // steps back and shows the six gardens to come, the heaviest pictures of the presentation.
  const calm = pageCount <= SHORT_FLOW_PAGES ? REST_PAUSE_MS : CALM_PAUSE_MS;
  return Array.from({ length: swipes }, (_, index) => ({
    pauseMs:
      index < swipes - 1 && (pageCount <= SHORT_FLOW_PAGES || index < swipes / 2)
        ? calm
        : FAST_PAUSE_MS,
    dragMs: DRAG_MS,
  }));
}

/** A quick flick of the fast phase: a page forwards (`1`) or back (`-1`). */
export interface PlannedFlick extends PlannedSwipe {
  direction: 1 | -1;
}

/**
 * The owner's second closure on the introduction (D66): 25 swipes in 19 s, often 0.4 to 0.6 s
 * apart, back and forth. After the calm walk to the last page, 30 quick flicks: two pages back,
 * one forwards, again and again, 0.45 s apart (faster than the release spring settles), so that
 * the whole flow is walked back to its first page with the pages always caught while they slide.
 */
export const FLICK_COUNT = 30;
const FLICK_PAUSE_MS = 450;
const FLICK_DRAG_MS = 150;

export function flickPlan(count: number = FLICK_COUNT): PlannedFlick[] {
  const pattern = [-1, -1, 1] as const;
  return Array.from({ length: Math.max(0, count) }, (_, index) => ({
    pauseMs: FLICK_PAUSE_MS,
    dragMs: FLICK_DRAG_MS,
    direction: pattern[index % pattern.length] ?? -1,
  }));
}

/** The calls of the 3D garden's controller the script makes (the gestures' own). */
export interface GardenControllerHandle {
  dragStart: () => void;
  dragMove: (dx: number, dy: number) => void;
  dragEnd: (velocityX: number, isCanceled: boolean) => void;
  pinchStart: (focal: { x: number; y: number }) => void;
  pinchMove: (scale: number, focal: { x: number; y: number }) => void;
  pinchEnd: () => void;
  doubleTap: (point: { x: number; y: number }) => void;
}

export interface FriendPageHandle {
  encourage: () => void;
  scrollTo: (y: number) => void;
}

export interface FriendScriptDependencies {
  waitForHandle: <T>(name: string, timeoutMs: number) => Promise<T | undefined>;
  sleep: (ms: number) => Promise<void>;
  log: (line: string) => void;
  /** The clock of the progress lines; Date.now on the phone. */
  now?: () => number;
}

const FOCAL = { x: 190, y: 260 };
const FRAME_MS = 16;
/** A pinch on a real phone takes under a second; past this it is the simulator's missing GPU. */
const SLOW_PINCH_BUDGET_MS = 20_000;
const GARDEN_WAIT_MS = 90_000;
const PAGE_WAIT_MS = 30_000;
/** The garden's first frame, its model and its reveal. */
const GARDEN_SETTLE_MS = 6000;

export async function runFriendScript({
  waitForHandle,
  sleep,
  log,
  now = Date.now,
}: FriendScriptDependencies): Promise<void> {
  const step = async (name: string, run: () => Promise<void> | void) => {
    log(`friend: ${name}`);
    try {
      await run();
    } catch (error) {
      log(`friend: error in ${name}: ${error instanceof Error ? error.message : String(error)}`);
    }
  };
  // Every tenth frame is logged with the time since the pinch began: the crash hunt of 2 December
  // 2026 stopped inside « pinch in » with the app alive, and a slow frame and a hang looked alike.
  const pinch =
    (name: string, controller: GardenControllerHandle, from: number, to: number) => async () => {
      const started = now();
      controller.pinchStart(FOCAL);
      const frames = 40;
      for (let frame = 1; frame <= frames; frame += 1) {
        controller.pinchMove(from + ((to - from) * frame) / frames, FOCAL);
        await sleep(FRAME_MS);
        const spent = now() - started;
        // The simulator has no GPU: on a friend's close-up a frame took 12 s (3 December 2026),
        // and the hunt never reached the steps after the pinch. Past the budget, the fingers
        // jump to where they were going, so the pinch still ends where it should.
        if (spent > SLOW_PINCH_BUDGET_MS && frame < frames) {
          log(`friend: ${name}, hurried after frame ${frame}/${frames} (${Math.round(spent)} ms)`);
          controller.pinchMove(to, FOCAL);
          await sleep(FRAME_MS);
          break;
        }
        if (frame % 10 === 0) {
          log(`friend: ${name}, frame ${frame}/${frames} after ${Math.round(spent)} ms`);
        }
      }
      controller.pinchEnd();
      log(`friend: ${name}, released`);
      await sleep(700);
    };

  const controller = await waitForHandle<GardenControllerHandle>(
    'garden-controller',
    GARDEN_WAIT_MS,
  );
  const page = await waitForHandle<FriendPageHandle>('friend-page', PAGE_WAIT_MS);
  if (controller === undefined) log('friend: no garden controller (the garden did not mount)');
  if (page === undefined) log('friend: no friend page (the page did not mount)');
  await sleep(GARDEN_SETTLE_MS);

  if (controller !== undefined) {
    await step('pinch in', pinch('pinch in', controller, 1, 2.6));
    await step('drag to turn', async () => {
      const started = now();
      controller.dragStart();
      for (let frame = 1; frame <= 30; frame += 1) {
        controller.dragMove(frame * 6, frame * 1.5);
        await sleep(FRAME_MS);
        const spent = now() - started;
        // Same budget as the pinches: past it, the finger jumps to the end of its path.
        if (spent > SLOW_PINCH_BUDGET_MS && frame < 30) {
          log(`friend: drag to turn, hurried after frame ${frame}/30 (${Math.round(spent)} ms)`);
          controller.dragMove(30 * 6, 30 * 1.5);
          await sleep(FRAME_MS);
          break;
        }
      }
      controller.dragEnd(900, false);
      await sleep(1500);
    });
    await step('double tap', async () => {
      controller.doubleTap(FOCAL);
      await sleep(900);
      controller.doubleTap(FOCAL);
      await sleep(900);
    });
    await step('pinch out', pinch('pinch out', controller, 1, 0.7));
  }
  if (page !== undefined) {
    await step('press Encourager', async () => {
      page.encourage();
      await sleep(2000);
    });
    await step('scroll down and up', async () => {
      for (const y of [150, 400, 700, 400, 0]) {
        page.scrollTo(y);
        await sleep(900);
      }
    });
  }
  if (controller !== undefined)
    await step(
      'pinch again after the scroll',
      pinch('pinch again after the scroll', controller, 1, 2.2),
    );
  await sleep(2000);
  log('friend: done');
}

/**
 * D155: whether the hunt opens Réglages › Revoir la présentation after the first day. Only once
 * the introduction is finished: before that, the route sends a first launch back to the home
 * (`src/app/onboarding/index.tsx`), the pager never mounts, and the hunt of `ecdfba8a` waited a
 * quarter of an hour for its swipes.
 */
export function presentationStep(
  isIntroductionFinished: boolean,
): { readonly opens: true } | { readonly opens: false; readonly line: string } {
  if (isIntroductionFinished) return { opens: true };
  return {
    opens: false,
    line: 'auto-run: the introduction is not finished: Réglages › Revoir la présentation sends a first launch to the home, the pages are skipped',
  };
}

export interface MovingWait {
  /** What is waited for. */
  readonly isDone: () => boolean;
  /** A key that changes whenever the thing waited for moves on (a swipe made, a day passed). */
  readonly progress: () => string;
  /** Nothing moved for this long: it has stopped. */
  readonly stallMs: number;
  readonly now: () => number;
  readonly sleep: (ms: number) => Promise<void>;
  readonly pollMs?: number;
}

/**
 * D155 (skill `systematic-debugging`, `condition-based-waiting.md`): waits for a state, as long as
 * what leads to it moves, and not for a time chosen in advance; gives up only once it has stopped.
 */
export async function waitWhileMoving({
  isDone,
  progress,
  stallMs,
  now,
  sleep,
  pollMs = 500,
}: MovingWait): Promise<{ readonly done: boolean; readonly waitedMs: number }> {
  const started = now();
  let last = progress();
  let movedAt = started;
  for (;;) {
    if (isDone()) return { done: true, waitedMs: now() - started };
    const at = now();
    const key = progress();
    if (key !== last) {
      last = key;
      movedAt = at;
    }
    if (at - movedAt > stallMs) return { done: false, waitedMs: at - started };
    await sleep(pollMs);
  }
}
