import { useCallback, useSyncExternalStore } from 'react';

import type { KeyValueStorage } from '@/store';
import {
  EMPTY_PROGRESS,
  parseProgress,
  recordStepScore,
  serializeProgress,
  type MemorizeProgress,
  type MemorizeStep,
} from '@/domain/memorize';

import { MEMORIZE_SCREEN_CONFIG } from './config';

/**
 * The best scores of memorization, shared by the screens and kept on the device. A storage that
 * fails is not an error for the person: the scores of this session still show.
 */
export interface ProgressStore {
  get(): MemorizeProgress;
  subscribe(listener: () => void): () => void;
  load(): Promise<void>;
  record(surah: number, step: MemorizeStep, score: number): void;
}

export function createProgressStore(storage: KeyValueStorage | null): ProgressStore {
  let progress = EMPTY_PROGRESS;
  let loaded: Promise<void> | null = null;
  const listeners = new Set<() => void>();
  const tell = () => listeners.forEach((listener) => listener());
  return {
    get: () => progress,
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
          const stored = parseProgress(await storage.getItem(MEMORIZE_SCREEN_CONFIG.storageKey));
          // A score recorded while loading wins over the stored one if it is better.
          let merged = stored;
          for (const [surah, scores] of Object.entries(progress.surahs)) {
            for (const [step, score] of Object.entries(scores)) {
              merged = recordStepScore(
                merged,
                Number(surah),
                step as MemorizeStep,
                score as number,
              );
            }
          }
          progress = merged;
          tell();
        } catch {
          // Unreadable storage: start from what this session knows.
        }
      })();
      return loaded;
    },
    record(surah, step, score) {
      const next = recordStepScore(progress, surah, step, score);
      if (next === progress) return;
      progress = next;
      tell();
      storage?.setItem(MEMORIZE_SCREEN_CONFIG.storageKey, serializeProgress(next)).catch(() => {
        // Not kept on the device this time; the screen still shows it.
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

let shared: ProgressStore | null = null;
function sharedStore(): ProgressStore {
  shared ??= createProgressStore(deviceStorageOrNull());
  void shared.load();
  return shared;
}

/** The progress, kept up to date, and the way to record a score. */
export function useMemorizeProgress(): {
  progress: MemorizeProgress;
  record: (surah: number, step: MemorizeStep, score: number) => void;
} {
  const store = sharedStore();
  const progress = useSyncExternalStore(store.subscribe, store.get, store.get);
  const record = useCallback(
    (surah: number, step: MemorizeStep, score: number) => store.record(surah, step, score),
    [store],
  );
  return { progress, record };
}
