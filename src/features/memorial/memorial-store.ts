import { useCallback, useSyncExternalStore } from 'react';

import { quranStructure } from '@/data/quran';
import {
  createDemoMemorialKhatmas,
  DEMO_COMPLETED_MEMORIAL_ID,
  DEMO_MEMORIAL_ID,
} from '@/data/memorial';
import {
  createMemorialKhatma,
  parseMemorialKhatmas,
  serializeMemorialKhatmas,
  type MemorialKhatma,
  type MemorialReader,
} from '@/domain/memorial';
import type { Gender } from '@/domain/shared/gender';
import type { LocalDate } from '@/domain/shared/local-date';
import type { KeyValueStorage } from '@/store';

import { MEMORIAL_SCREEN_CONFIG } from './config';

/** The khatmas made on this phone, and the demonstration's once something asked for them. */
export interface MemorialState {
  readonly local: readonly MemorialKhatma[];
  readonly demo: readonly MemorialKhatma[] | null;
  /** The device's khatmas have been read (or there was nothing to read them from). */
  readonly isLoaded: boolean;
}

export interface NewKhatmaRequest {
  readonly deceasedName: string;
  readonly gender: Gender;
  readonly self: MemorialReader;
  readonly today: LocalDate;
}

/**
 * The memorial khatmas, shared by the screens. With no server (the migration is written, not
 * applied: D59), a khatma lives on the phone that made it, and the demonstration's two khatmas
 * live in memory, as the Proches tab does (D33). A storage that fails is not an error for the
 * person: what this session did still shows.
 */
export interface MemorialStore {
  get(): MemorialState;
  subscribe(listener: () => void): () => void;
  load(): Promise<void>;
  /** The demonstration's khatmas, made once for the day and the person (`createDemoMemorialKhatmas`). */
  seedDemo(today: LocalDate, self: MemorialReader): void;
  create(request: NewKhatmaRequest): MemorialKhatma;
  /** Applies a rule of the domain to one khatma; an error of the rule reaches the caller. */
  update(id: string, change: (khatma: MemorialKhatma) => MemorialKhatma): void;
}

const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Six characters of the invitation alphabet; `random` gives a number from 0 to 1. */
export function newInviteCode(random: () => number = Math.random): string {
  return Array.from(
    { length: MEMORIAL_SCREEN_CONFIG.inviteCodeLength },
    () => CODE_LETTERS[Math.floor(random() * CODE_LETTERS.length)] ?? 'A',
  ).join('');
}

export function isDemoMemorial(id: string): boolean {
  return id === DEMO_MEMORIAL_ID || id === DEMO_COMPLETED_MEMORIAL_ID;
}

export function createMemorialStore(
  storage: KeyValueStorage | null,
  random: () => number = Math.random,
): MemorialStore {
  let state: MemorialState = { local: [], demo: null, isLoaded: storage === null };
  let loaded: Promise<void> | null = null;
  const listeners = new Set<() => void>();
  const set = (next: MemorialState) => {
    state = next;
    listeners.forEach((listener) => listener());
  };
  const save = (local: readonly MemorialKhatma[]) => {
    storage
      ?.setItem(MEMORIAL_SCREEN_CONFIG.storageKey, serializeMemorialKhatmas(local))
      .catch(() => {
        // Not kept on the device this time; the screens still show it.
      });
  };
  return {
    get: () => state,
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
          const stored = parseMemorialKhatmas(
            await storage.getItem(MEMORIAL_SCREEN_CONFIG.storageKey),
          );
          // A khatma made while loading is kept with the stored ones.
          const made = state.local.filter((khatma) => !stored.some((s) => s.id === khatma.id));
          set({ ...state, local: [...stored, ...made], isLoaded: true });
        } catch (error) {
          console.error('The memorial khatmas could not be read back.', error);
          set({ ...state, isLoaded: true });
        }
      })();
      return loaded;
    },
    seedDemo(today, self) {
      if (state.demo !== null) return;
      set({
        ...state,
        demo: createDemoMemorialKhatmas({ today, self, ranges: quranStructure.hizbPageRanges() }),
      });
    },
    create({ deceasedName, gender, self, today }) {
      const khatma = createMemorialKhatma({
        id: `local-${Date.now().toString(36)}-${Math.floor(random() * 1e9).toString(36)}`,
        inviteCode: newInviteCode(random),
        deceasedName,
        gender,
        createdOn: today,
        creator: self,
      });
      const local = [...state.local, khatma];
      set({ ...state, local });
      save(local);
      return khatma;
    },
    update(id, change) {
      const demo = state.demo;
      if (demo !== null && demo.some((khatma) => khatma.id === id)) {
        set({ ...state, demo: demo.map((khatma) => (khatma.id === id ? change(khatma) : khatma)) });
        return;
      }
      const current = state.local.find((khatma) => khatma.id === id);
      if (current === undefined) throw new RangeError(`No memorial khatma ${id}`);
      const next = change(current);
      if (next === current) return;
      const local = state.local.map((khatma) => (khatma.id === id ? next : khatma));
      set({ ...state, local });
      save(local);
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

let shared: MemorialStore | null = null;

/** The app's store, loaded from the device on first use. */
export function sharedMemorialStore(): MemorialStore {
  shared ??= createMemorialStore(deviceStorageOrNull());
  void shared.load();
  return shared;
}

/** Tests: a store of their own in place of the app's. */
export function replaceSharedMemorialStore(store: MemorialStore | null): void {
  shared = store;
}

/** The state of the app's store, kept current. */
export function useMemorialState(): { state: MemorialState; store: MemorialStore } {
  const store = sharedMemorialStore();
  const subscribe = useCallback((listener: () => void) => store.subscribe(listener), [store]);
  const state = useSyncExternalStore(subscribe, store.get, store.get);
  return { state, store };
}

/** One khatma by id, among the phone's and the demonstration's; null if there is none. */
export function findKhatma(state: MemorialState, id: string): MemorialKhatma | null {
  return (
    state.local.find((khatma) => khatma.id === id) ??
    state.demo?.find((khatma) => khatma.id === id) ??
    null
  );
}
