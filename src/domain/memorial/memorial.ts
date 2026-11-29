import { PAGE_COUNT } from '../quran/types';
import type { Gender } from '../shared/gender';
import type { LocalDate } from '../shared/local-date';
import { MEMORIAL_CONFIG } from './config';
import { MemorialRefusalError } from './errors';
import type { HizbRanges, HizbShare, MemorialKhatma, MemorialReader, ReaderId } from './types';

/** A name as the khatma keeps it: trimmed, inner spaces collapsed; refused when empty or long. */
export function normalizeMemorialName(raw: string, maxLength: number): string {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name === '') throw new MemorialRefusalError('name-empty');
  if ([...name].length > maxLength) throw new MemorialRefusalError('name-too-long');
  return name;
}

function assertWhole(value: number, min: number, max: number, label: string): void {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new RangeError(`${label} must be a whole number from ${min} to ${max}, got ${value}`);
  }
}

export function assertHizbRanges(ranges: HizbRanges): void {
  if (ranges.length !== MEMORIAL_CONFIG.hizbCount) {
    throw new RangeError(
      `Expected the ${MEMORIAL_CONFIG.hizbCount} hizb ranges, got ${ranges.length}`,
    );
  }
}

function reader(khatma: MemorialKhatma, readerId: ReaderId): MemorialReader {
  const found = khatma.readers.find((candidate) => candidate.id === readerId);
  if (found === undefined) throw new MemorialRefusalError('not-a-reader');
  return found;
}

export interface NewMemorialKhatma {
  readonly id: string;
  readonly inviteCode: string;
  readonly deceasedName: string;
  readonly gender: Gender;
  readonly createdOn: LocalDate;
  readonly creator: MemorialReader;
}

/** A new khatma: the 60 hizb free, the creator its first reader. */
export function createMemorialKhatma(input: NewMemorialKhatma): MemorialKhatma {
  if (!MEMORIAL_CONFIG.inviteCodePattern.test(input.inviteCode)) {
    throw new RangeError(`Invalid invitation code: ${input.inviteCode}`);
  }
  const creator = {
    id: input.creator.id,
    name: normalizeMemorialName(input.creator.name, MEMORIAL_CONFIG.readerNameMaxLength),
  };
  return {
    id: input.id,
    inviteCode: input.inviteCode,
    deceased: {
      name: normalizeMemorialName(input.deceasedName, MEMORIAL_CONFIG.nameMaxLength),
      gender: input.gender,
    },
    createdOn: input.createdOn,
    createdBy: creator.id,
    readers: [creator],
    shares: Array.from({ length: MEMORIAL_CONFIG.hizbCount }, (_, index): HizbShare => ({
      hizb: index + 1,
      readerId: null,
      pagesRead: [],
      lastReadOn: null,
    })),
    completedOn: null,
  };
}

/** A relative joins the khatma (once). */
export function joinMemorialKhatma(
  khatma: MemorialKhatma,
  newReader: MemorialReader,
): MemorialKhatma {
  const name = normalizeMemorialName(newReader.name, MEMORIAL_CONFIG.readerNameMaxLength);
  if (khatma.readers.some((existing) => existing.id === newReader.id)) return khatma;
  return { ...khatma, readers: [...khatma.readers, { id: newReader.id, name }] };
}

/** Takes the given hizb that are free; refused when none is free (and none is already mine). */
function takeHizbs(
  khatma: MemorialKhatma,
  hizbs: readonly number[],
  readerId: ReaderId,
): MemorialKhatma {
  reader(khatma, readerId);
  if (khatma.completedOn !== null) throw new MemorialRefusalError('khatma-complete');
  const wanted = hizbs.map((hizb) => khatma.shares[hizb - 1] as HizbShare);
  const free = wanted.filter((share) => share.readerId === null);
  if (free.length === 0) {
    if (wanted.some((share) => share.readerId === readerId)) return khatma;
    throw new MemorialRefusalError('part-taken');
  }
  const taken = new Set(free.map((share) => share.hizb));
  return {
    ...khatma,
    shares: khatma.shares.map((share) => (taken.has(share.hizb) ? { ...share, readerId } : share)),
  };
}

/** A reader takes a juz: its two hizb, or the one still free when another reader holds half. */
export function takeJuz(khatma: MemorialKhatma, juz: number, readerId: ReaderId): MemorialKhatma {
  assertWhole(juz, 1, MEMORIAL_CONFIG.juzCount, 'A juz');
  const first = (juz - 1) * MEMORIAL_CONFIG.hizbPerJuz + 1;
  return takeHizbs(khatma, [first, first + 1], readerId);
}

/** A reader takes one hizb. */
export function takeHizb(khatma: MemorialKhatma, hizb: number, readerId: ReaderId): MemorialKhatma {
  assertWhole(hizb, 1, MEMORIAL_CONFIG.hizbCount, 'A hizb');
  return takeHizbs(khatma, [hizb], readerId);
}

/** Whether every page of the share's range has been read. */
export function isShareDone(share: HizbShare, ranges: HizbRanges): boolean {
  const range = ranges[share.hizb - 1];
  if (range === undefined) throw new RangeError(`No pages for hizb ${share.hizb}`);
  return share.pagesRead.length === range.lastPage - range.firstPage + 1;
}

export interface MemorialPageRead {
  readonly readerId: ReaderId;
  readonly page: number;
  readonly date: LocalDate;
}

/**
 * A page read for the deceased: it counts in each of the reader's hizb that holds it (a page can
 * end one hizb and start the next), once. A page outside the reader's parts changes nothing. The
 * last page of the khatma completes it, on the day it was read.
 */
export function recordMemorialPage(
  khatma: MemorialKhatma,
  { readerId, page, date }: MemorialPageRead,
  ranges: HizbRanges,
): MemorialKhatma {
  assertHizbRanges(ranges);
  assertWhole(page, 1, PAGE_COUNT, 'A page');
  let changed = false;
  const shares = khatma.shares.map((share) => {
    const range = ranges[share.hizb - 1];
    if (share.readerId !== readerId || range === undefined) return share;
    if (page < range.firstPage || page > range.lastPage) return share;
    if (share.pagesRead.includes(page)) return share;
    changed = true;
    return {
      ...share,
      pagesRead: [...share.pagesRead, page].sort((a, b) => a - b),
      lastReadOn: date,
    };
  });
  if (!changed) return khatma;
  const isComplete =
    khatma.completedOn === null && shares.every((share) => isShareDone(share, ranges));
  return { ...khatma, shares, completedOn: isComplete ? date : khatma.completedOn };
}
