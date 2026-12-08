/**
 * The hour of the check's photographs (`-screenCheckHour`, docs/BUILD.md, "Contrôle des écrans").
 * Kept apart from `door.ts` because the home screen and the reader read it, and the door's
 * launcher imports the home screen: this module imports nothing of the app (nor does
 * `launch-arguments.ts`, which reads the phone's launch or, in a browser, the page's address). The flag is written
 * out here for the bundler, as in `door.ts`: a build made without it loses the branch.
 */

import { canReadLaunch, readLaunchArgument } from './launch-arguments';
import {
  CHECK_ARGUMENTS,
  CHECK_WEEK_SEED,
  parseCheckHour,
  parseCheckLaunch,
  pinnedClock,
  profileDayAsked,
  weekEndingClock,
} from './parse';

function readClock(): (() => Date) | null {
  if (process.env.EXPO_PUBLIC_SCREEN_CHECK !== '1' || !canReadLaunch()) return null;
  const minutes = parseCheckHour(readLaunchArgument(CHECK_ARGUMENTS.hour), true);
  return minutes === null ? null : pinnedClock(minutes);
}

/** A clock pinned to the hour the check asked for; null in every other case (the real clock). */
export const screenCheckClock: (() => Date) | null = readClock();

function isCheckLaunch(): boolean {
  return process.env.EXPO_PUBLIC_SCREEN_CHECK === '1' && canReadLaunch();
}

function readWeekClock(): (() => Date) | null {
  if (!isCheckLaunch() || readLaunchArgument(CHECK_ARGUMENTS.seed) !== CHECK_WEEK_SEED) return null;
  return weekEndingClock(parseCheckHour(readLaunchArgument(CHECK_ARGUMENTS.hour), true));
}

/**
 * The clock of the profile's week in the check (`-screenCheckSeed week`, D134): the last Sunday,
 * so that its week is filled from Monday whatever day the check runs; null in every other case.
 */
export const screenCheckWeekClock: (() => Date) | null = readWeekClock();

function readHeldDay(): number | null {
  if (!isCheckLaunch()) return null;
  const launch = parseCheckLaunch(readLaunchArgument, true);
  return launch === null ? null : profileDayAsked(launch);
}

/** The day of the profile's canal the check holds, as the finger would (D134); null otherwise. */
export const screenCheckHeldDay: number | null = readHeldDay();
