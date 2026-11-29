import { useCallback, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { quranStructure } from '@/data/quran';
import {
  joinMemorialKhatma,
  recordMemorialPage,
  takeHizb,
  takeJuz,
  type MemorialKhatma,
  type MemorialReader,
} from '@/domain/memorial';
import type { Gender } from '@/domain/shared/gender';
import { useSelfDisplayName } from '@/features/friends';
import { deviceLocalDate, useToday } from '@/features/home/use-today';
import { useOptionalAppStore } from '@/store';

import { khatmaModel, type GridMode, type KhatmaModel } from './memorial-model';
import { findKhatma, isDemoMemorial, useMemorialState } from './memorial-store';

/** The name the demonstration's khatmas give the person using the app (as the Proches demo). */
const DEMO_SELF_NAME = 'Omar';

/**
 * The person using the app, as a reader of a khatma: the phone's own id while there is no server
 * (the seed the app drew at its first launch), and the name of the account, or « Moi ».
 */
export function useMemorialSelf(): MemorialReader {
  const { t } = useTranslation('memorial');
  const seed = useOptionalAppStore((state) => state.settings.userSeed, 0);
  const accountName = useSelfDisplayName();
  return useMemo(
    () => ({ id: `self-${seed}`, name: accountName ?? t('self.name') }),
    [seed, accountName, t],
  );
}

export interface MemorialActions {
  /** Takes a juz or a hizb; an error of the rules (`MemorialRefusalError`) reaches the caller. */
  readonly take: (mode: GridMode, number: number) => void;
  /** A page read in the reader opened for this khatma. */
  readonly recordPage: (page: number) => void;
}

export type MemorialKhatmaState =
  /** The device's khatmas, or the demonstration's, are still being read. */
  | { readonly status: 'loading' }
  | { readonly status: 'missing' }
  | {
      readonly status: 'ready';
      readonly khatma: MemorialKhatma;
      readonly model: KhatmaModel;
      /** A khatma of the demonstration (« Exemple »), not one the person made. */
      readonly isExample: boolean;
      readonly self: MemorialReader;
      readonly actions: MemorialActions;
    };

/** One khatma, its screen's model and what can be done with it. */
export function useMemorialKhatma(id: string): MemorialKhatmaState {
  const { state, store } = useMemorialState();
  const self = useMemorialSelf();
  const today = useToday();
  const isExample = isDemoMemorial(id);
  useEffect(() => {
    if (isExample) store.seedDemo(today, { id: self.id, name: DEMO_SELF_NAME });
  }, [isExample, store, today, self.id]);
  const khatma = findKhatma(state, id);
  const ranges = quranStructure.hizbPageRanges();
  const model = useMemo(
    () => (khatma === null ? null : khatmaModel(khatma, self.id, today, ranges)),
    [khatma, self.id, today, ranges],
  );
  const take = useCallback(
    (mode: GridMode, number: number) =>
      store.update(id, (current) => {
        const joined = joinMemorialKhatma(current, self);
        return mode === 'juz'
          ? takeJuz(joined, number, self.id)
          : takeHizb(joined, number, self.id);
      }),
    [store, id, self],
  );
  const recordPage = useCallback(
    (page: number) =>
      store.update(id, (current) =>
        recordMemorialPage(
          current,
          { readerId: self.id, page, date: deviceLocalDate(new Date()) },
          quranStructure.hizbPageRanges(),
        ),
      ),
    [store, id, self.id],
  );
  const actions = useMemo(() => ({ take, recordPage }), [take, recordPage]);
  if (khatma === null || model === null) {
    const isReading = isExample ? state.demo === null : !state.isLoaded;
    return { status: isReading ? 'loading' : 'missing' };
  }
  return { status: 'ready', khatma, model, isExample, self, actions };
}

/** Makes a khatma on this phone; returns its id. */
export function useCreateMemorial(): (deceasedName: string, gender: Gender) => string {
  const { store } = useMemorialState();
  const self = useMemorialSelf();
  const today = useToday();
  return useCallback(
    (deceasedName, gender) => store.create({ deceasedName, gender, self, today }).id,
    [store, self, today],
  );
}

/** The khatmas made on this phone, for the entry card. */
export function useMyMemorials(): readonly KhatmaModel[] {
  const { state } = useMemorialState();
  const self = useMemorialSelf();
  const today = useToday();
  return useMemo(() => {
    const ranges = quranStructure.hizbPageRanges();
    return state.local.map((khatma) => khatmaModel(khatma, self.id, today, ranges));
  }, [state.local, self.id, today]);
}
