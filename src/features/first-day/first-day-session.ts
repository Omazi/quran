/**
 * Whether the system's tab bar shows (D150): hidden while the first day is told on the home (the
 * story's foot is where the bar would be), back as the goal's sheet goes down. One value for the
 * app, outside React, read by the tabs' layout.
 */

import { useSyncExternalStore } from 'react';

let showsTabBar = true;
const listeners = new Set<() => void>();

export function firstDayShowsTabBar(shows: boolean): void {
  if (shows === showsTabBar) return;
  showsTabBar = shows;
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const read = () => showsTabBar;

/** True while the first day's story hides the tab bar. */
export function useFirstDayHidesTabBar(): boolean {
  return !useSyncExternalStore(subscribe, read, read);
}
