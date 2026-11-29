import { daysBetween, type LocalDate } from '../shared/local-date';
import { MEMORIAL_CONFIG } from './config';
import { assertHizbRanges, isShareDone } from './memorial';
import type {
  HizbCell,
  HizbRanges,
  HizbShare,
  JuzCell,
  MemorialCompletion,
  MemorialKhatma,
  MemorialProgress,
  MyPart,
  PartCell,
  ReaderId,
} from './types';

function rangeOf(ranges: HizbRanges, hizb: number) {
  const range = ranges[hizb - 1];
  if (range === undefined) throw new RangeError(`No pages for hizb ${hizb}`);
  return range;
}

/** The distinct pages read in some shares (a page shared by two hizb is one page). */
function pagesReadIn(shares: readonly HizbShare[]): number {
  return new Set(shares.flatMap((share) => share.pagesRead)).size;
}

/** One cell of the grid for some neighbouring shares (one hizb, or the two of a juz). */
function cellOf(shares: readonly HizbShare[], ranges: HizbRanges): PartCell {
  const first = shares[0] as HizbShare;
  const last = shares[shares.length - 1] as HizbShare;
  const firstPage = rangeOf(ranges, first.hizb).firstPage;
  const lastPage = rangeOf(ranges, last.hizb).lastPage;
  const readerIds = [
    ...new Set(shares.flatMap((share) => (share.readerId === null ? [] : [share.readerId]))),
  ];
  const freeHizbs = shares.filter((share) => share.readerId === null).map((share) => share.hizb);
  const isDone = shares.every((share) => isShareDone(share, ranges));
  return {
    status: isDone ? 'done' : readerIds.length === 0 ? 'free' : 'reading',
    readerIds,
    freeHizbs,
    firstPage,
    lastPage,
    pagesRead: pagesReadIn(shares),
    pageCount: lastPage - firstPage + 1,
  };
}

function sharesOfJuz(khatma: MemorialKhatma, juz: number): HizbShare[] {
  const start = (juz - 1) * MEMORIAL_CONFIG.hizbPerJuz;
  return khatma.shares.slice(start, start + MEMORIAL_CONFIG.hizbPerJuz) as HizbShare[];
}

/** The 30 juz as the grid shows them: who reads, how far, or free. */
export function juzCellsOf(khatma: MemorialKhatma, ranges: HizbRanges): readonly JuzCell[] {
  assertHizbRanges(ranges);
  return Array.from({ length: MEMORIAL_CONFIG.juzCount }, (_, index) => ({
    juz: index + 1,
    ...cellOf(sharesOfJuz(khatma, index + 1), ranges),
  }));
}

/** The 60 hizb as the grid shows them. */
export function hizbCellsOf(khatma: MemorialKhatma, ranges: HizbRanges): readonly HizbCell[] {
  assertHizbRanges(ranges);
  return khatma.shares.map((share) => ({ hizb: share.hizb, ...cellOf([share], ranges) }));
}

/** Where the khatma stands. */
export function memorialProgressOf(khatma: MemorialKhatma, ranges: HizbRanges): MemorialProgress {
  assertHizbRanges(ranges);
  const hizbDone = khatma.shares.filter((share) => isShareDone(share, ranges)).length;
  const juzDone = juzCellsOf(khatma, ranges).filter((cell) => cell.status === 'done').length;
  const holders = new Set(
    khatma.shares.flatMap((share) => (share.readerId === null ? [] : [share.readerId])),
  );
  return {
    juzDone,
    hizbDone,
    pagesRead: pagesReadIn(khatma.shares),
    readerCount: holders.size,
    isComplete: khatma.completedOn !== null,
  };
}

/**
 * The parts a reader holds, in mushaf order: the two hizb of a juz held together are that juz,
 * a hizb alone is a hizb. The current part is the first one not read to its end.
 */
export function myPartsOf(
  khatma: MemorialKhatma,
  readerId: ReaderId,
  ranges: HizbRanges,
): { readonly all: readonly MyPart[]; readonly current: MyPart | null } {
  assertHizbRanges(ranges);
  const all: MyPart[] = [];
  for (let juz = 1; juz <= MEMORIAL_CONFIG.juzCount; juz += 1) {
    const shares = sharesOfJuz(khatma, juz);
    const mine = shares.filter((share) => share.readerId === readerId);
    const groups =
      mine.length === shares.length
        ? [{ kind: 'juz' as const, number: juz, shares: mine }]
        : mine.map((share) => ({ kind: 'hizb' as const, number: share.hizb, shares: [share] }));
    for (const group of groups) {
      const cell = cellOf(group.shares, ranges);
      const read = new Set(group.shares.flatMap((share) => share.pagesRead));
      let nextPage = cell.firstPage;
      while (nextPage <= cell.lastPage && read.has(nextPage)) nextPage += 1;
      const isDone = cell.status === 'done';
      all.push({
        kind: group.kind,
        number: group.number,
        firstPage: cell.firstPage,
        lastPage: cell.lastPage,
        pagesRead: cell.pagesRead,
        pageCount: cell.pageCount,
        nextPage: isDone ? cell.firstPage : nextPage,
        isDone,
      });
    }
  }
  return { all, current: all.find((part) => !part.isDone) ?? null };
}

/** The readers with a page counted on that day, in the order they joined. */
export function readersWhoReadOn(khatma: MemorialKhatma, date: LocalDate): readonly ReaderId[] {
  const readToday = new Set(
    khatma.shares.flatMap((share) =>
      share.lastReadOn === date && share.readerId !== null ? [share.readerId] : [],
    ),
  );
  return khatma.readers.filter((reader) => readToday.has(reader.id)).map((reader) => reader.id);
}

/** Who completed the khatma and in how many days; null while pages remain. */
export function completionOf(khatma: MemorialKhatma): MemorialCompletion | null {
  if (khatma.completedOn === null) return null;
  const holders = new Set(khatma.shares.map((share) => share.readerId));
  return {
    readerNames: khatma.readers
      .filter((reader) => holders.has(reader.id))
      .map((reader) => reader.name),
    days: daysBetween(khatma.createdOn, khatma.completedOn) + 1,
  };
}

/**
 * The step of the memorial garden: born at step 8 (the water and the lawns, never bare earth),
 * then growing with the pages read for the deceased, to the last step on the day the khatma is
 * complete. It never fades: nothing here knows of days without reading.
 */
export function memorialGardenStep(khatma: MemorialKhatma, ranges: HizbRanges): number {
  const { gardenFirstStep, gardenLastStep, mushafPages } = MEMORIAL_CONFIG;
  if (khatma.completedOn !== null) return gardenLastStep;
  const pages = memorialProgressOf(khatma, ranges).pagesRead;
  const grown = Math.floor(((gardenLastStep - gardenFirstStep) * pages) / mushafPages);
  return Math.min(gardenLastStep - 1, gardenFirstStep + grown);
}
