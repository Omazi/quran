/**
 * CHECK BUILD ONLY (loaded through `door.ts`; a published bundle does not contain it). Tells the
 * iOS check when the home screen, or the profile (D134), can be photographed (D117).
 *
 * The check used to wait a number of seconds, then take its picture: the photographs of
 * 5 December 2026 fell in the middle of moments (the header gone, the camera at the basin, a
 * drop falling) or before the garden was drawn at all (a frame takes ten seconds on its
 * simulator). The app now writes one line in `screen-check-state.txt`, in its own folder, which
 * the check waits for (tools/ci/wait-screen.py): `rest` when the home screen and its garden are
 * at rest and that state is on the screen; `moment first-water` when the launch asked to see
 * that moment (`-screenCheckSeed first-water`) and the garden is held at its heart; `moment
 * launch-clouds` when the entrance is held at that instant (`-screenCheckSeed launch-clouds`,
 * D140: the launch's hook says so through the `launch-held` handle). In a browser
 * (the web export of the check's build) the same lines are kept in `globalThis.screenCheckState`.
 *
 * D157: beside them, from the first frame of the home garden on, the line on its first frames
 * (`frames …`, `ground-experiment.ts`), written again each time it changes, rest or not: the check
 * copies the last one once its film of the launch is over. D158: and the journal of what the home
 * told its garden (`events …`), the same way.
 */

import { File, Paths } from 'expo-file-system';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { setConsoleFunction } from 'three';

import {
  GROUND_CHECK_HANDLE,
  groundDiagnosisLine,
  type GroundCheckRequest,
} from '@/features/garden';
// Imported here only, so that a published bundle does not hold it (D155).
import {
  createCheckFrames,
  parseGroundVariant,
} from '@/features/garden/garden3d/ground-experiment';

import { getHandle, openHandles, publishHandle } from './handles';
import { createHeldClock, type HeldClock } from './held-clock';
import { readLaunchArgument } from './launch-arguments';
import { CHECK_ARGUMENTS, type CheckLaunch, type CheckMoment } from './parse';
import { createRestWatch, turnedOnceCalm, type GardenRest } from './rest-watch';
import { createThreeConsoleWatch } from './three-console';

// The home screen and its garden publish themselves from here on (as auto-run.tsx does).
openHandles();

// D153: the home garden watches its ground for the line written at each photograph (this handle
// is what tells it so, before it mounts), and what three.js says in its console is kept for it.
// D155: its frames are drawn by the check's own (`ground-experiment.ts`), composed as the launch
// asks (`-screenCheckGroundVariant`, the experiment on the missing ground; `normal` otherwise),
// with the GL's errors read after each step of the first frames.
function askedGroundVariant() {
  try {
    return parseGroundVariant(readLaunchArgument(CHECK_ARGUMENTS.groundVariant));
  } catch {
    // No launch arguments to read (a test without the native settings): the app's own way.
    return parseGroundVariant(undefined);
  }
}
const groundCheck: GroundCheckRequest = { frames: createCheckFrames(askedGroundVariant()) };
publishHandle(GROUND_CHECK_HANDLE, groundCheck);
const threeConsole = createThreeConsoleWatch((type, message, ...params) => {
  // eslint-disable-next-line no-console -- three.js's own console, passed on as it was.
  console[type](message, ...params);
});
setConsoleFunction(threeConsole.handle);

/** The line on the ground of the garden photographed (D153), or null for a garden without one. */
function describeGround(garden: GardenRest): string | null {
  const diagnosis = garden.diagnose?.() ?? null;
  return diagnosis === null
    ? null
    : groundDiagnosisLine(diagnosis, { three: threeConsole.messages() });
}

/**
 * D155: when the word is this long in coming, the ground's line is written all the same, with what
 * holds the rest back. Before the check's own wait ends (tools/ci/screens.py: 90 s for a rest,
 * 150 s for a moment, counted from the launch).
 */
const WAITING_LINE_MS = { rest: 70_000, moment: 130_000 } as const;

export const STATE_FILE = 'screen-check-state.txt';

/**
 * Who says the screen photographed is at rest: the screen's own calm and its garden's. The home
 * and its living garden; on the profile (D134), the profile (its figures are on the screen, its
 * garden's own art is there) and the garden's portrait (its 3D image is whole on the screen).
 */
const REST_HANDLES = {
  home: { screen: ['home-rest'], garden: 'home-garden-rest' },
  // The art too: a level garden's pack may come after its placeholder was drawn (« Oasis »,
  // 8 December 2026).
  profile: { screen: ['profile-rest', 'profile-art-rest'], garden: 'garden-portrait-rest' },
  // D162: a friend's page, once the friend's own garden is there and drawn in 3D; not the home
  // that stays mounted under it.
  friend: { screen: ['friend-rest'], garden: 'friend-garden-rest' },
} as const;

/**
 * D162: the second picture of a friend's page (`-screenCheckPage 2`) shows its garden turned by
 * an eighth of a turn: the island seen from a side, not from its corner, so that the turn shows
 * at a glance in the photograph.
 */
export const CHECK_FRIEND_TURN = Math.PI / 4;

/** D162: the line on what a friend's garden waited for (`friend-garden ...`), or null. */
function describeFriend(): string | null {
  return getHandle<{ describe: () => string }>('friend-garden-state')?.describe() ?? null;
}

/** One answer for several: calm once all are there and all say so. */
function allCalm(names: readonly string[]): (() => boolean) | undefined {
  const all = names.map((name) => getHandle<() => boolean>(name));
  if (all.some((calm) => calm === undefined)) return undefined;
  return () => all.every((calm) => calm?.() === true);
}

/** How often the app looks whether its screen is at rest. */
const POLL_MS = 250;

/**
 * How long after it starts a moment is held, on the garden's own clock. « La première eau »: the
 * key picture « L'eau monte » of the validated mockup (`sequence-premiere-page-fr.jpg`: 3 250 ms,
 * the impact being at 2 480 ms): the drop has landed, the basin fills, the wave of light crosses
 * the gold plan.
 */
export const CHECK_MOMENT_HOLD_MS: Readonly<Record<CheckMoment, number>> = {
  'first-water': 770,
};

const screenFrames = {
  now: () => performance.now(),
  request: (callback: (time: number) => void) => requestAnimationFrame(callback),
  cancel: (id: number) => cancelAnimationFrame(id),
};

/** Where the lines go: the file the check reads on the phone, a global in a browser. */
function stateSink(): { reset: () => void; write: (line: string) => void } {
  const stamp = (line: string) => `${line} ${Math.round(performance.now())} ms`;
  if (Platform.OS === 'web') {
    const kept: string[] = [];
    (globalThis as { screenCheckState?: string[] }).screenCheckState = kept;
    return { reset: () => kept.splice(0), write: (line) => kept.push(stamp(line)) };
  }
  const file = () => new File(Paths.document, STATE_FILE);
  return {
    // A file that cannot be written is not a finding: the check then waits its longest and
    // photographs anyway.
    reset: () => {
      try {
        const state = file();
        if (state.exists) state.delete();
        state.create();
        state.writeSync('launch\n', { append: true });
      } catch {
        // see above
      }
    },
    write: (line) => {
      try {
        file().writeSync(`${stamp(line)}\n`, { append: true });
      } catch {
        // see above
      }
    },
  };
}

/** The clock of the home garden for a launch that asks to see a moment; none otherwise. */
function momentClock(moment: CheckMoment | null): HeldClock | null {
  if (moment === null) return null;
  const clock = createHeldClock(screenFrames);
  publishHandle('garden-check', {
    frames: clock.frames,
    // The moment asked plays: the garden's clock stops a little after, at the moment's heart.
    onMoment: (played: string) => {
      if (played === moment) clock.holdAfter(CHECK_MOMENT_HOLD_MS[moment]);
    },
  });
  return clock;
}

export function ScreenCheckRestSignal({ launch }: { launch: CheckLaunch }) {
  const gardenMoment = launch.moment ?? null;
  const launchMoment = launch.launchMoment ?? null;
  const moment = gardenMoment ?? launchMoment;
  // Before the home garden is made: it takes its clock when it mounts.
  const [clock] = useState(() => momentClock(gardenMoment));
  useEffect(() => {
    const sink = stateSink();
    sink.reset();
    const isFriend = launch.screen === 'friend';
    const names =
      REST_HANDLES[launch.screen === 'profile' ? 'profile' : isFriend ? 'friend' : 'home'];
    const garden = () => getHandle<GardenRest>(names.garden);
    // The friend's page turned once for its second picture: the same answer every look after.
    let turned: (() => boolean) | null = null;
    const home = () => {
      const calm = allCalm(names.screen);
      if (calm === undefined || !isFriend || launch.page !== 2) return calm;
      turned ??= turnedOnceCalm(calm, garden, CHECK_FRIEND_TURN);
      return turned;
    };
    const watch = createRestWatch({
      home,
      garden,
      moment,
      isHeld: () =>
        launchMoment !== null
          ? (getHandle<() => boolean>('launch-held')?.() ?? false)
          : (clock?.isHeld() ?? false),
      write: sink.write,
      // A friend's garden has no ground to read: what it waited for, and how long.
      describeGround: isFriend ? () => describeFriend() : describeGround,
      describeAbsent: isFriend ? describeFriend : undefined,
      waitingLookSteps: Math.round(WAITING_LINE_MS[moment === null ? 'rest' : 'moment'] / POLL_MS),
    });
    // D157: what the frames drawn so far say, as soon as it changes; nothing waits for it.
    // D158: and the journal of what the home told its garden.
    const written = { frames: null as string | null, events: null as string | null };
    const writeFrames = () => {
      const frames = getHandle<GroundCheckRequest>(GROUND_CHECK_HANDLE)?.frames;
      for (const kind of ['frames', 'events'] as const) {
        const line = (kind === 'frames' ? frames?.framesLine() : frames?.eventsLine()) ?? null;
        if (line === null || line === written[kind]) continue;
        written[kind] = line;
        sink.write(line);
      }
    };
    const timer = setInterval(() => {
      watch.step();
      writeFrames();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [moment, launchMoment, clock, launch.screen, launch.page]);
  return null;
}
