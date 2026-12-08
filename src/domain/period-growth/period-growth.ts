/**
 * What a period made grow in the garden in progress, and the garden as it was on an evening: for
 * the profile's sentence « Six nouveautés : un olivier, la fontaine… » and its canal under the
 * finger (D134). Pure: the days are parameters, the journal and the hizb ranges are given.
 *
 * The garden gains one element per hizb completed (docs/specs/garden.md): the n-th hizb completed
 * in a khatma brings the n-th element of the catalogue, whatever its number in the mushaf (pages
 * can be read in any order). A hizb is completed on the day of the latest of its pages, as the
 * khatm module dates it (spec rule 10).
 */

import { GARDEN_CATALOG, type GardenElement } from '@/domain/garden';
import { getKhatmProgress, type HizbPageRange, type ReadingJournal } from '@/domain/khatm';
import { compareLocalDates, type LocalDate } from '@/domain/shared/local-date';

/** An element of the garden that arrived: the step it is (1 to 60), what it is, and when. */
export interface GardenArrival {
  readonly step: number;
  readonly element: GardenElement;
  readonly date: LocalDate;
}

export interface PeriodGrowth {
  readonly khatm: number;
  /** The elements whose hizb was completed in the period, oldest first. */
  readonly arrivals: readonly GardenArrival[];
  /** The element that grows now and the pages left to bring it; null once the khatma is complete. */
  readonly next: { readonly element: GardenElement; readonly pagesLeft: number } | null;
}

export interface PeriodGrowthInput {
  readonly journal: ReadingJournal;
  readonly hizbPageRanges: readonly HizbPageRange[];
  /** The khatma whose garden is told: the one in progress on the profile. */
  readonly khatm: number;
  /** First and last day of the period, both included. */
  readonly from: LocalDate;
  readonly to: LocalDate;
  /** The garden's elements, in the order they arrive; the app's catalogue by default. */
  readonly catalog?: readonly GardenElement[];
}

/** The day each hizb of `khatm` was completed, in the order they were completed. */
function completions(
  journal: ReadingJournal,
  hizbPageRanges: readonly HizbPageRange[],
  khatm: number,
): { readonly hizb: number; readonly date: LocalDate }[] {
  const pageDates = new Map<number, LocalDate>();
  for (const entry of journal) {
    if (entry.khatm === khatm) pageDates.set(entry.page, entry.date);
  }
  const done: { hizb: number; date: LocalDate }[] = [];
  for (const range of hizbPageRanges) {
    let latest: LocalDate | null = null;
    for (let page = range.firstPage; page <= range.lastPage; page += 1) {
      const date = pageDates.get(page);
      if (date === undefined) {
        latest = null;
        break;
      }
      if (latest === null || compareLocalDates(date, latest) > 0) latest = date;
    }
    if (latest !== null) done.push({ hizb: range.hizb, date: latest });
  }
  // The same day, the mushaf's order: the order the pages are most often read in.
  return done.sort((a, b) => compareLocalDates(a.date, b.date) || a.hizb - b.hizb);
}

function elementAt(catalog: readonly GardenElement[], step: number): GardenElement {
  const element = catalog[step - 1];
  if (element === undefined) {
    throw new RangeError(`The garden has no step ${step} (${catalog.length} steps)`);
  }
  return element;
}

/** What the period grew in the garden of `khatm`, and what grows next. */
export function getPeriodGrowth({
  journal,
  hizbPageRanges,
  khatm,
  from,
  to,
  catalog = GARDEN_CATALOG,
}: PeriodGrowthInput): PeriodGrowth {
  if (compareLocalDates(from, to) > 0) {
    throw new RangeError(`The period ends (${to}) before it starts (${from})`);
  }
  const arrivals = completions(journal, hizbPageRanges, khatm)
    .map(({ date }, index) => ({ step: index + 1, element: elementAt(catalog, index + 1), date }))
    .filter(({ date }) => compareLocalDates(date, from) >= 0 && compareLocalDates(date, to) <= 0);
  const progress = getKhatmProgress(journal, khatm, hizbPageRanges);
  const next = progress.isComplete
    ? null
    : {
        element: elementAt(catalog, progress.hizbCompleted + 1),
        pagesLeft: progress.currentHizbPageCount - progress.currentHizbPagesRead,
      };
  return { khatm, arrivals, next };
}

export interface EveningInput {
  readonly journal: ReadingJournal;
  readonly hizbPageRanges: readonly HizbPageRange[];
  readonly khatm: number;
  readonly day: LocalDate;
}

/**
 * The garden of `khatm` at the end of `day`: the hizb completed by then, and the pages read by
 * then of the one growing (the `hizbDone` and `pagesInHizb` of the garden's portrait).
 */
export function gardenOnEvening({ journal, hizbPageRanges, khatm, day }: EveningInput): {
  readonly hizbDone: number;
  readonly pagesInHizb: number;
} {
  const until = journal.filter((entry) => compareLocalDates(entry.date, day) <= 0);
  const progress = getKhatmProgress(until, khatm, hizbPageRanges);
  return { hizbDone: progress.hizbCompleted, pagesInHizb: progress.currentHizbPagesRead };
}
