/**
 * What the statistics of the profile show, as plain numbers (D134, « La semaine au jardin »): the
 * counts of a period, its time, the slabs of its canal (each day's pages and hasanat), what the
 * period grew in the garden in progress, and each khatma. Pure: the day is a parameter, and
 * nothing here formats a word (the screen does). Every count comes from `src/domain/stats`
 * (docs/specs/stats.md); what grew, from `src/domain/period-growth`.
 */

import {
  estimateFinishDate,
  getCurrentKhatm,
  type HizbPageRange,
  type ReadingJournal,
} from '@/domain/khatm';
import { getPeriodGrowth, type GardenArrival, type PeriodGrowth } from '@/domain/period-growth';
import { addDays, parseLocalDate, type LocalDate } from '@/domain/shared/local-date';
import {
  getDailyReadingStats,
  getKhatmStats,
  getPeriodRange,
  getReadingStats,
  getSecondsInPeriod,
  type DaySeconds,
  type PageStatsTable,
  type ReadingCounts,
  type SecondsByDay,
  type StatsPeriod,
} from '@/domain/stats';

import { PROFILE_STATS_CONFIG } from './config';

export const STATS_PERIODS: readonly StatsPeriod[] = ['today', 'week', 'month', 'all-time'];

/** One slab of the canal: a day, or a month for the whole history. */
export interface ChartBar {
  /** First day the slab covers; its key. */
  readonly start: LocalDate;
  /** Last day the slab covers (the same day for a day slab). */
  readonly end: LocalDate;
  /** Pages read for the first time in their khatma: the width of the water. */
  readonly pages: number;
  /** The estimate of the hasanat: the figure in gold under the finger. */
  readonly hasanat: number;
  /** The bar that holds today. */
  readonly isCurrent: boolean;
  /** A day after today, shown as a slot without a bar. */
  readonly isFuture: boolean;
}

export interface StatsChart {
  readonly unit: 'day' | 'month';
  readonly bars: readonly ChartBar[];
  /** The slab with the most hasanat, the earliest of equals; null when every slab is empty. */
  readonly best: ChartBar | null;
}

export interface KhatmaSummary {
  readonly khatm: number;
  readonly counts: ReadingCounts;
  readonly isComplete: boolean;
  /** Day of its last page read so far: the day it ended when it is complete. */
  readonly lastDate: LocalDate;
  /**
   * The day it would end at the pace of the daily goal (the estimate the home screen gave,
   * `estimateFinishDate` of the khatm module); null once it is complete.
   */
  readonly estimatedFinishDate: LocalDate | null;
}

export interface ProfileStats {
  /** False on a first launch: no page read and no time counted, ever. */
  readonly hasAnything: boolean;
  /** False until a first page is read: the profile's first day (D134). */
  readonly hasRead: boolean;
  readonly counts: ReadingCounts;
  readonly time: DaySeconds;
  readonly chart: StatsChart;
  /** The khatma in progress first. */
  readonly khatmas: readonly KhatmaSummary[];
  /** What the period grew in the garden in progress, and what grows next. */
  readonly growth: PeriodGrowth;
  /** The elements that arrived over the whole canal, for the slab under the finger. */
  readonly chartArrivals: readonly GardenArrival[];
}

export interface ProfileStatsInput {
  readonly journal: ReadingJournal;
  readonly table: PageStatsTable;
  readonly timeSpent: SecondsByDay;
  readonly period: StatsPeriod;
  readonly today: LocalDate;
  /** The 60 hizb of the mushaf: when an element of the garden arrived. */
  readonly hizbPageRanges: readonly HizbPageRange[];
  /** The person's daily goal, in pages: the pace of the estimated end of a khatma. */
  readonly dailyGoalPages: number;
}

function assertDailyGoal(pages: number): void {
  if (!Number.isInteger(pages) || pages < 1) {
    throw new RangeError(
      `Invalid daily goal: ${pages} (expected a whole number of pages, at least 1)`,
    );
  }
}

const MONTH_PREFIX_LENGTH = 'YYYY-MM'.length;

function firstOfMonth(date: LocalDate): LocalDate {
  return parseLocalDate(`${date.slice(0, MONTH_PREFIX_LENGTH)}-01`);
}

/** The first day of the month `months` months away from the month of `date`. */
function shiftMonth(date: LocalDate, months: number): LocalDate {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7)) - 1 + months;
  const shifted = new Date(Date.UTC(year, month, 1));
  return parseLocalDate(shifted.toISOString().slice(0, 'YYYY-MM-DD'.length));
}

function lastOfMonth(date: LocalDate): LocalDate {
  return addDays(shiftMonth(date, 1), -1);
}

/** Days since Monday: 0 on a Monday, 6 on a Sunday. */
function weekdayFromMonday(date: LocalDate): number {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return (weekday + 6) % 7;
}

/** The days a chart covers for a period, and whether its bars are days or months. */
function chartRange(
  period: StatsPeriod,
  today: LocalDate,
): { unit: 'day' | 'month'; from: LocalDate; to: LocalDate } {
  switch (period) {
    case 'today':
      return {
        unit: 'day',
        from: addDays(today, 1 - PROFILE_STATS_CONFIG.daysShownForToday),
        to: today,
      };
    case 'week': {
      const monday = addDays(today, -weekdayFromMonday(today));
      return { unit: 'day', from: monday, to: addDays(monday, 6) };
    }
    case 'month':
      return { unit: 'day', from: firstOfMonth(today), to: lastOfMonth(today) };
    case 'all-time':
      return {
        unit: 'month',
        from: shiftMonth(today, 1 - PROFILE_STATS_CONFIG.monthsShownForAllTime),
        to: lastOfMonth(today),
      };
    default:
      throw new RangeError(`Invalid period: ${JSON.stringify(period)}`);
  }
}

function buildChart(input: ProfileStatsInput): StatsChart {
  const { journal, table, period, today } = input;
  const { unit, from, to } = chartRange(period, today);
  // Days after today hold nothing yet: the domain is only asked up to today.
  const lastCounted = to < today ? to : today;
  const daily = getDailyReadingStats(journal, table, from, lastCounted);
  const countsByDay = new Map(daily.map((counts) => [counts.date, counts]));
  const dayPages = (date: LocalDate) => countsByDay.get(date)?.pages ?? 0;
  const dayHasanat = (date: LocalDate) => countsByDay.get(date)?.hasanatEstimate ?? 0;

  const bars: ChartBar[] = [];
  if (unit === 'day') {
    for (let date = from; date <= to; date = addDays(date, 1)) {
      bars.push({
        start: date,
        end: date,
        pages: date > today ? 0 : dayPages(date),
        hasanat: date > today ? 0 : dayHasanat(date),
        isCurrent: date === today,
        isFuture: date > today,
      });
    }
  } else {
    for (let start = from; start <= to; start = shiftMonth(start, 1)) {
      const end = lastOfMonth(start);
      let pages = 0;
      let hasanat = 0;
      for (let date = start; date <= end && date <= today; date = addDays(date, 1)) {
        pages += dayPages(date);
        hasanat += dayHasanat(date);
      }
      bars.push({
        start,
        end,
        pages,
        hasanat,
        isCurrent: start <= today && today <= end,
        isFuture: false,
      });
    }
  }

  const best = bars.reduce<ChartBar | null>(
    (highest, bar) => (bar.hasanat > (highest?.hasanat ?? 0) ? bar : highest),
    null,
  );
  return { unit, bars, best };
}

function buildKhatmas(
  journal: ReadingJournal,
  table: PageStatsTable,
  today: LocalDate,
  dailyGoalPages: number,
): KhatmaSummary[] {
  const lastDates = new Map<number, LocalDate>();
  const pageCounts = new Map<number, number>();
  for (const entry of journal) {
    const previous = lastDates.get(entry.khatm);
    if (previous === undefined || entry.date > previous) lastDates.set(entry.khatm, entry.date);
    pageCounts.set(entry.khatm, (pageCounts.get(entry.khatm) ?? 0) + 1);
  }
  return [...lastDates.keys()]
    .sort((a, b) => b - a)
    .map((khatm) => {
      const isComplete = pageCounts.get(khatm) === table.length;
      return {
        khatm,
        counts: getKhatmStats(journal, table, khatm),
        isComplete,
        // Present: the keys come from this map.
        lastDate: lastDates.get(khatm) as LocalDate,
        estimatedFinishDate: isComplete
          ? null
          : estimateFinishDate(journal, khatm, today, { kind: 'daily-goal', dailyGoalPages }),
      };
    });
}

/** The first day anything of the journal was read: where « Depuis le début » starts. */
function firstDayOf(journal: ReadingJournal, today: LocalDate): LocalDate {
  return journal.reduce<LocalDate>(
    (first, entry) => (entry.date < first ? entry.date : first),
    today,
  );
}

/** The whole statistics of the profile for one period. */
export function buildProfileStats(input: ProfileStatsInput): ProfileStats {
  assertDailyGoal(input.dailyGoalPages);
  const { journal, table, timeSpent, period, today, dailyGoalPages, hizbPageRanges } = input;
  const chart = buildChart(input);
  // The garden on the profile is the one in progress (the next one, bare, once a khatma ended).
  const khatm = getCurrentKhatm(journal);
  const range = getPeriodRange(period, today);
  const growth = getPeriodGrowth({
    journal,
    hizbPageRanges,
    khatm,
    from: range.from ?? firstDayOf(journal, today),
    to: range.to ?? today,
  });
  const first = chart.bars[0]?.start ?? today;
  const chartArrivals = getPeriodGrowth({
    journal,
    hizbPageRanges,
    khatm,
    from: first < today ? first : today,
    to: today,
  }).arrivals;
  return {
    hasAnything: journal.length > 0 || Object.keys(timeSpent).length > 0,
    hasRead: journal.length > 0,
    counts: getReadingStats(journal, table, period, today),
    time: getSecondsInPeriod(timeSpent, period, today),
    chart,
    khatmas: buildKhatmas(journal, table, today, dailyGoalPages),
    growth,
    chartArrivals,
  };
}
