import { useMemo, useState } from 'react';

import { quranStructure } from '@/data/quran';
import { getCurrentKhatm, type HizbPageRange } from '@/domain/khatm';
import { gardenOnEvening } from '@/domain/period-growth';
import type { LocalDate } from '@/domain/shared/local-date';
import type { PageStatsTable, StatsPeriod } from '@/domain/stats';
import { useToday, type Clock } from '@/features/home';
import { useAppStore } from '@/store';

import { profileCheckClock } from './check-clock';
import { usePageStatsTable } from './page-stats-table';
import { usePreviewedStatsSource } from './state-preview';
import { buildProfileStats, type ProfileStats } from './stats-model';

/** The garden in progress as it was at the end of a day: for the portrait under the finger. */
export interface GardenEvening {
  readonly hizbDone: number;
  readonly pagesInHizb: number;
}

export type ProfileStatsModel =
  | { readonly status: 'loading' }
  | { readonly status: 'failed' }
  | {
      readonly status: 'ready';
      readonly period: StatsPeriod;
      readonly today: LocalDate;
      /** The pace of the estimated end of the khatma in progress, said beside it. */
      readonly dailyGoalPages: number;
      readonly stats: ProfileStats;
      /** The garden in progress at the end of `day` (a day held on the canal). */
      readonly gardenOn: (day: LocalDate) => GardenEvening;
    };

export interface ProfileStatsActions {
  readonly selectPeriod: (period: StatsPeriod) => void;
}

export interface ProfileStatsDependencies {
  /** Defaults to the device clock. */
  readonly clock?: Clock;
  /** Defaults to the table of the app's mushaf, built once. */
  readonly loadTable?: () => Promise<PageStatsTable>;
  /** Defaults to the 60 hizb of the app's mushaf. */
  readonly hizbPageRanges?: readonly HizbPageRange[];
}

/** The period first shown: the week, which has a shape on a chart from the first days. */
const FIRST_PERIOD: StatsPeriod = 'week';
/** The device's clock, or the check's (the week of its pictures always filled, D134). */
const systemClock: Clock = profileCheckClock ?? (() => new Date());

/**
 * The profile's model (D134): the person's journal and time over the period they chose, what it
 * grew in the garden in progress, rebuilt only when one of them, the table or the day changes.
 */
export function useProfileStats({
  clock = systemClock,
  loadTable,
  hizbPageRanges = quranStructure.hizbPageRanges(),
}: ProfileStatsDependencies = {}): {
  model: ProfileStatsModel;
  actions: ProfileStatsActions;
} {
  const today = useToday(clock);
  const tableState = usePageStatsTable(loadTable);
  const storedJournal = useAppStore((state) => state.journal);
  const storedTime = useAppStore((state) => state.timeSpent);
  const dailyGoalPages = useAppStore((state) => state.settings.dailyGoalPages);
  const { journal, timeSpent } = usePreviewedStatsSource({
    journal: storedJournal,
    timeSpent: storedTime,
  });
  const [period, setPeriod] = useState<StatsPeriod>(FIRST_PERIOD);

  const model = useMemo((): ProfileStatsModel => {
    if (tableState.status !== 'ready') return tableState;
    try {
      const stats = buildProfileStats({
        journal,
        table: tableState.table,
        timeSpent,
        period,
        today,
        dailyGoalPages,
        hizbPageRanges,
      });
      const khatm = getCurrentKhatm(journal);
      const gardenOn = (day: LocalDate) => gardenOnEvening({ journal, hizbPageRanges, khatm, day });
      return { status: 'ready', period, today, dailyGoalPages, stats, gardenOn };
    } catch (error) {
      // A damaged journal: an explanation on screen, never made-up numbers.
      console.error('The statistics could not be computed.', error);
      return { status: 'failed' };
    }
  }, [tableState, journal, timeSpent, period, today, dailyGoalPages, hizbPageRanges]);

  const actions = useMemo(() => ({ selectPeriod: setPeriod }), []);
  return { model, actions };
}
