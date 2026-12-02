import { useCallback, useSyncExternalStore } from 'react';

import type { UserId } from '@/domain/social';
import type { KeyValueStorage } from '@/store';

import { FRIENDS_LIST_CONFIG, NO_CLOSENESS, type Closeness } from './friends-list-model';

/**
 * Pinned friends and the encouragements counted on this phone (recommandation.md, section 7:
 * « un réglage par proche, gardé sur le téléphone d’abord, rien à changer au serveur »).
 */

const STORAGE_KEY = 'friends.closeness.v1';

export function canPin(closeness: Closeness, userId: UserId): boolean {
  return (
    closeness.pinned.includes(userId) || closeness.pinned.length < FRIENDS_LIST_CONFIG.mostPinned
  );
}

/** Pins or unpins a friend; pinning a sixth friend is refused (`canPin` says it before). */
export function pinnedOrNot(closeness: Closeness, userId: UserId, isPinned: boolean): Closeness {
  const has = closeness.pinned.includes(userId);
  if (has === isPinned) return closeness;
  if (!isPinned) return { ...closeness, pinned: closeness.pinned.filter((id) => id !== userId) };
  if (!canPin(closeness, userId)) {
    throw new RangeError(`pinnedOrNot: ${FRIENDS_LIST_CONFIG.mostPinned} friends at most`);
  }
  return { ...closeness, pinned: [...closeness.pinned, userId] };
}

export function recordEncouragement(closeness: Closeness, userId: UserId): Closeness {
  const count = closeness.encouragements[userId] ?? 0;
  return { ...closeness, encouragements: { ...closeness.encouragements, [userId]: count + 1 } };
}

export function serializeCloseness(closeness: Closeness): string {
  return JSON.stringify(closeness);
}

/** What was kept, or nothing when there is nothing or it is damaged (never half of it). */
export function parseCloseness(text: string | null): Closeness {
  if (text === null) return NO_CLOSENESS;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return NO_CLOSENESS;
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return NO_CLOSENESS;
  const { pinned, encouragements } = value as { pinned?: unknown; encouragements?: unknown };
  const pinnedOk = Array.isArray(pinned) && pinned.every((id) => typeof id === 'string');
  const countsOk =
    typeof encouragements === 'object' &&
    encouragements !== null &&
    !Array.isArray(encouragements) &&
    Object.values(encouragements).every(
      (count) => typeof count === 'number' && Number.isInteger(count) && count >= 0,
    );
  if (!pinnedOk || !countsOk) return NO_CLOSENESS;
  return {
    pinned: (pinned as string[]).slice(0, FRIENDS_LIST_CONFIG.mostPinned),
    encouragements: encouragements as Record<string, number>,
  };
}

/** Shared by the screens and kept on the device; a storage that fails keeps this session's. */
export interface ClosenessStore {
  get(): Closeness;
  subscribe(listener: () => void): () => void;
  load(): Promise<void>;
  change(update: (closeness: Closeness) => Closeness): void;
}

export function createClosenessStore(storage: KeyValueStorage | null): ClosenessStore {
  let closeness = NO_CLOSENESS;
  let loaded: Promise<void> | null = null;
  const listeners = new Set<() => void>();
  const tell = () => listeners.forEach((listener) => listener());
  return {
    get: () => closeness,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    load() {
      loaded ??= (async () => {
        if (storage === null) return;
        try {
          const stored = parseCloseness(await storage.getItem(STORAGE_KEY));
          // What this session did before the storage answered is kept on top of it.
          if (closeness === NO_CLOSENESS) closeness = stored;
          tell();
        } catch {
          // Unreadable storage: this session's only.
        }
      })();
      return loaded;
    },
    change(update) {
      const next = update(closeness);
      if (next === closeness) return;
      closeness = next;
      tell();
      storage?.setItem(STORAGE_KEY, serializeCloseness(next)).catch(() => {
        // Not kept this time; the screen still shows it.
      });
    },
  };
}

function deviceStorageOrNull(): KeyValueStorage | null {
  try {
    // Loaded on first use: the tests that never open these screens never load the native storage.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('@/data/storage') as typeof import('@/data/storage')).deviceStorage;
  } catch {
    return null;
  }
}

let shared: ClosenessStore | null = null;

/** For tests: a store of their own (null: back to the device's). */
export function replaceClosenessStore(store: ClosenessStore | null): void {
  shared = store;
}

function sharedStore(): ClosenessStore {
  shared ??= createClosenessStore(deviceStorageOrNull());
  void shared.load();
  return shared;
}

/** The closeness, kept current, and the two ways to change it. */
export function useCloseness(): {
  closeness: Closeness;
  setPinned: (userId: UserId, isPinned: boolean) => void;
  countEncouragement: (userId: UserId) => void;
} {
  const store = sharedStore();
  const closeness = useSyncExternalStore(store.subscribe, store.get, store.get);
  const setPinned = useCallback(
    (userId: UserId, isPinned: boolean) =>
      store.change((current) =>
        canPin(current, userId) ? pinnedOrNot(current, userId, isPinned) : current,
      ),
    [store],
  );
  const countEncouragement = useCallback(
    (userId: UserId) => store.change((current) => recordEncouragement(current, userId)),
    [store],
  );
  return { closeness, setPinned, countEncouragement };
}
