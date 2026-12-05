import { useCallback, useEffect, useRef, useState } from 'react';

import type { KeyValueStorage } from '@/store';

import {
  FIRST_MOMENTS,
  readFirstMoments,
  writeFirstMoments,
  type FirstMomentsSeen,
} from './first-moments';

/** The device's storage, loaded when needed (the tests give none: no first moment). */
function deviceStorageOrNull(): KeyValueStorage | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('@/data/storage') as typeof import('@/data/storage')).deviceStorage;
  } catch {
    return null;
  }
}

/**
 * What the person has already seen of the moments shown once in the life of a garden (D111), kept
 * on the device. `seen` is null until the device has answered, and stays null without a storage:
 * a moment is never shown to someone who may have seen it.
 */
export function useFirstMoments(given?: KeyValueStorage | null): {
  seen: FirstMomentsSeen | null;
  /** The moment was seen: never again. */
  mark: (moment: keyof FirstMomentsSeen) => void;
} {
  const [storage] = useState(() => (given !== undefined ? given : deviceStorageOrNull()));
  const [seen, setSeen] = useState<FirstMomentsSeen | null>(null);
  const latest = useRef<FirstMomentsSeen | null>(null);
  useEffect(() => {
    if (storage === null) return undefined;
    let isCurrent = true;
    const answer = (text: string | null) => {
      if (!isCurrent) return;
      latest.current = readFirstMoments(text);
      setSeen(latest.current);
    };
    // A storage that cannot answer: as if everything had been seen (nothing is shown twice).
    storage
      .getItem(FIRST_MOMENTS.storageKey)
      .then(answer, () => answer(writeFirstMoments({ water: true, goal: true })));
    return () => {
      isCurrent = false;
    };
  }, [storage]);
  const mark = useCallback(
    (moment: keyof FirstMomentsSeen) => {
      const was = latest.current;
      if (was === null || was[moment]) return;
      latest.current = { ...was, [moment]: true };
      setSeen(latest.current);
      storage
        ?.setItem(FIRST_MOMENTS.storageKey, writeFirstMoments(latest.current))
        .catch(() => undefined);
    },
    [storage],
  );
  return { seen, mark };
}
