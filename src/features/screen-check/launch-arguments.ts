/**
 * Where the check's build reads what a launch asks (`-screenCheckGo garden`, `-screenCheckSeed
 * young-left`, `-screenCheckHour 22`...): the launch arguments of the phone on iOS, and the page's
 * address in a browser (`?screenCheckGo=garden&screenCheckSeed=young-left&screenCheckHour=22`,
 * D117), so that the same seeds, at the same hours, can be photographed from the web export of
 * the check's build on a machine without a Mac (the iOS check takes 1 h 40 a pass).
 *
 * It imports nothing of the app: the pinned clock reads it, and the home screen reads the clock.
 * Callers keep the build flag written out next to their own code, for the bundler: a build made
 * without `EXPO_PUBLIC_SCREEN_CHECK=1` never calls this.
 */

import { Platform, Settings } from 'react-native';

/** The value of one launch argument, by its name; undefined when the launch does not give it. */
export function readLaunchArgument(name: string): unknown {
  if (Platform.OS === 'ios') return Settings.get(name);
  if (Platform.OS !== 'web') return undefined;
  const search = (globalThis as { location?: { search?: unknown } }).location?.search;
  if (typeof search !== 'string' || search === '') return undefined;
  return new URLSearchParams(search).get(name) ?? undefined;
}

/** Whether the check can be asked anything on this platform: the phone, or a browser. */
export function canReadLaunch(): boolean {
  return Platform.OS === 'ios' || Platform.OS === 'web';
}
