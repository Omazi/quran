import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';

import type { KeyValueStorage } from '@/store';

/**
 * « Apparence » (ui-award `settings.jpg`, owner's validated mockup, D95): the phone's appearance,
 * or always light, or always dark. The guideline advises against an app's own appearance setting
 * (dark-mode.md › Best practices: « Avoid offering an app-specific appearance setting »): it is
 * kept because the owner's mockup asks for it, it starts on the phone's, and the phone's stays the
 * first choice of the list (SKILLS.md, deviation register).
 *
 * A preference of this phone, not of the person's progress: it is kept apart from the stored
 * document (no new version) and it is not synced.
 */
export type AppearanceChoice = 'device' | 'light' | 'dark';

export const APPEARANCE_CHOICES: readonly AppearanceChoice[] = ['device', 'light', 'dark'];

/** Where the choice is kept on the phone. */
export const APPEARANCE_KEY = 'jannatuk.appearance';

/** What the system is told: React Native's override (`unspecified` gives the phone's back). */
export type ColorSchemeOverride = 'light' | 'dark' | 'unspecified';

function overrideOf(choice: AppearanceChoice): ColorSchemeOverride {
  return choice === 'device' ? 'unspecified' : choice;
}

/** A kept value read back: one of the three choices, anything else is the phone's. */
export function parseAppearanceChoice(value: string | null): AppearanceChoice {
  return APPEARANCE_CHOICES.find((choice) => choice === value) ?? 'device';
}

export interface AppearanceStore {
  get(): AppearanceChoice;
  subscribe(listener: () => void): () => void;
  /** Reads the kept choice and applies it: called once when the app starts. */
  load(): Promise<void>;
  /** Applies a choice at once and keeps it. */
  set(choice: AppearanceChoice): void;
}

export function createAppearanceStore(
  storage: KeyValueStorage | null,
  apply: (scheme: ColorSchemeOverride) => void,
): AppearanceStore {
  let choice: AppearanceChoice = 'device';
  const listeners = new Set<() => void>();
  return {
    get: () => choice,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    async load() {
      try {
        choice = parseAppearanceChoice((await storage?.getItem(APPEARANCE_KEY)) ?? null);
      } catch {
        // Unreadable: the phone's appearance, as before any choice.
        choice = 'device';
      }
      apply(overrideOf(choice));
      listeners.forEach((listener) => listener());
    },
    set(next) {
      if (next === choice) return;
      choice = next;
      apply(overrideOf(next));
      listeners.forEach((listener) => listener());
      storage?.setItem(APPEARANCE_KEY, next).catch(() => {
        // Not kept this time: the choice still holds until the app closes.
      });
    },
  };
}

let shared: AppearanceStore | undefined;

function deviceStorageOrNull(): KeyValueStorage | null {
  try {
    // Loaded on first use: the tests that never open the settings never load the native storage.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('@/data/storage') as typeof import('@/data/storage')).deviceStorage;
  } catch {
    return null;
  }
}

/**
 * Tells the system the appearance to use. react-native-web has no `setColorScheme`: there the page
 * follows the browser's `prefers-color-scheme`, and the call is skipped instead of throwing (it
 * stopped the web export on its first screen, D98).
 */
export function applyColorScheme(
  appearance: { setColorScheme?: (scheme: ColorSchemeOverride) => void },
  scheme: ColorSchemeOverride,
): void {
  if (typeof appearance.setColorScheme === 'function') appearance.setColorScheme(scheme);
}

/** The phone's one appearance store, applied through React Native's `Appearance`. */
export function sharedAppearanceStore(): AppearanceStore {
  shared ??= createAppearanceStore(deviceStorageOrNull(), (scheme) =>
    applyColorScheme(Appearance, scheme),
  );
  return shared;
}

/** The choice in force, and the way to change it, for the settings screen. */
export function useAppearanceChoice(): {
  choice: AppearanceChoice;
  setChoice: (choice: AppearanceChoice) => void;
} {
  const store = sharedAppearanceStore();
  const choice = useSyncExternalStore(store.subscribe, store.get, store.get);
  return { choice, setChoice: store.set };
}
