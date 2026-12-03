/**
 * Fakes of the phone for the tests of listening to a reciter: a player that plays nothing, a
 * private storage in memory, a silence that waits for the test, and a controller made of them.
 */
import { DOWNLOAD_FREE_SPACE_RESERVE_BYTES, type Connection } from '@/domain/audio';
import {
  createRecitationDownloads,
  loadSurahTimings,
  type NowPlaying,
  type PlayerStatus,
  type RecitationFilesPort,
  type SilenceTimer,
} from '@/data/audio';
import { createSuppression } from '@/data/feedback';
import { quranStructure } from '@/data/quran';
import type { KeyValueStorage } from '@/store';

import {
  createRecitationController,
  type ControllerPlayer,
  type RecitationControllerDeps,
} from '../recitation-controller';

export function fakePlayer() {
  const calls: string[] = [];
  const lockScreen: (NowPlaying | null)[] = [];
  let listener: ((status: PlayerStatus) => void) | null = null;
  const player: ControllerPlayer = {
    load: (uri) => calls.push(`load ${uri}`),
    holdSilence: () => calls.push('silence'),
    play: () => calls.push('play'),
    pause: () => calls.push('pause'),
    setRate: (rate) => calls.push(`rate ${rate}`),
    onStatus(next) {
      listener = next;
      return () => (listener = null);
    },
    setNowPlaying: (info) => lockScreen.push(info),
    release: () => calls.push('release'),
  };
  return {
    player,
    calls,
    lockScreen,
    status: (status: PlayerStatus) => listener?.(status),
    finish: (durationMs: number) =>
      listener?.({ positionMs: durationMs, durationMs, finished: true }),
  };
}

export function fakeTimer() {
  const pending: { ms: number; done: () => void; cancelled: boolean }[] = [];
  const timer: SilenceTimer = {
    start(ms, done) {
      const entry = { ms, done, cancelled: false };
      pending.push(entry);
      return () => (entry.cancelled = true);
    },
  };
  return { timer, pending };
}

export const PRIVATE_ROOT = 'file:///private/app/Documents/';

export function memoryFiles(options: { failOn?: (url: string) => boolean } = {}) {
  const files = new Set<string>();
  const fetched: string[] = [];
  let release: (() => void) | null = null;
  let isHeld = false;
  const port: RecitationFilesPort = {
    privateRoot: PRIVATE_ROOT,
    exists: (path) => files.has(path),
    async download(url, path) {
      if (isHeld) await new Promise<void>((resolve) => (release = resolve));
      if (options.failOn?.(url)) throw new Error('network down');
      fetched.push(url);
      files.add(path);
    },
    remove(path) {
      for (const file of [...files]) {
        if (file === path || file.startsWith(`${path}/`)) files.delete(file);
      }
    },
    listNames(folder) {
      return [...files]
        .filter((file) => file.startsWith(`${folder}/`))
        .map((file) => file.slice(folder.length + 1))
        .filter((name) => !name.includes('/'));
    },
    availableBytes: () => DOWNLOAD_FREE_SPACE_RESERVE_BYTES * 10,
    uriOf: (path) => `${PRIVATE_ROOT}${path}`,
  };
  return {
    port,
    files,
    fetched,
    /** Holds every download until `letGo` is called (a download in progress). */
    hold: () => (isHeld = true),
    letGo: () => {
      isHeld = false;
      release?.();
    },
  };
}

export function memoryStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  const storage: KeyValueStorage = {
    getItem: async (key) => items.get(key) ?? null,
    setItem: async (key, value) => {
      items.set(key, value);
    },
    removeItem: async (key) => {
      items.delete(key);
    },
  };
  return { storage, items };
}

/** A controller on fakes; every dependency can be given instead. */
export function fakeController(
  overrides: Partial<RecitationControllerDeps> = {},
  options: { failOn?: (url: string) => boolean } = {},
) {
  const player = fakePlayer();
  const silence = fakeTimer();
  const files = memoryFiles(options);
  const suppression = createSuppression();
  const modes: string[] = [];
  let connection: Connection = 'unknown';
  const connectionListeners = new Set<() => void>();
  const controller = createRecitationController({
    createPlayer: () => player.player,
    audioSession: {
      claim: async () => {
        modes.push('claim');
      },
      release: async (options) => {
        modes.push(options?.notifyOthers === false ? 'release, microphone' : 'release');
      },
    },
    timer: silence.timer,
    suppression,
    downloads: createRecitationDownloads(files.port),
    structure: quranStructure,
    loadTimings: loadSurahTimings,
    storage: null,
    nowPlaying: (item, reciter) => ({
      title:
        item.kind === 'verse' ? `${item.verse.surah}:${item.verse.verse}` : `basmala ${item.surah}`,
      artist: reciter.name.latin,
    }),
    connection: () => connection,
    subscribeToConnection(listener) {
      connectionListeners.add(listener);
      return () => connectionListeners.delete(listener);
    },
    artworkOf: (reciterId) => `file:///app/seals/${reciterId}.png`,
    ...overrides,
  });
  return {
    controller,
    player,
    silence,
    files,
    suppression,
    modes,
    /** The phone's network changes, and says so (expo-network). */
    setConnection: (next: Connection) => {
      connection = next;
      for (const listener of [...connectionListeners]) listener();
    },
  };
}

/** Lets the pending promises run (the downloads, the storage). */
export async function settle(): Promise<void> {
  for (let turn = 0; turn < 200; turn += 1) await Promise.resolve();
}
