import type { HizbPageRange } from '../quran/types';
import type { Gender } from '../shared/gender';
import type { LocalDate } from '../shared/local-date';

/** Who reads in a khatma: an account's id, or the phone's own id while there is no server. */
export type ReaderId = string;

export interface MemorialReader {
  readonly id: ReaderId;
  /** The name the khatma shows: "Sarah". */
  readonly name: string;
}

/**
 * One of the 60 hizb of the khatma: who holds it and which of its pages they have read. A page
 * counts once, on the day it was first read.
 */
export interface HizbShare {
  readonly hizb: number;
  readonly readerId: ReaderId | null;
  /** The pages of the hizb read for the deceased, sorted, each once. */
  readonly pagesRead: readonly number[];
  /** The day of the last page counted in this hizb; null before the first. */
  readonly lastReadOn: LocalDate | null;
}

/**
 * A khatma read by relatives for a person who has died (docs/design/lire-pour-un-defunt, D59).
 * The 60 hizb are its shares; a juz is two hizb held together.
 */
export interface MemorialKhatma {
  readonly id: string;
  /** What a relative types, or what the invitation link carries. */
  readonly inviteCode: string;
  /** The person read for: the name, and the gender the sentences agree with ("pour lui / elle"). */
  readonly deceased: { readonly name: string; readonly gender: Gender };
  readonly createdOn: LocalDate;
  readonly createdBy: ReaderId;
  /** In the order they joined, the creator first. */
  readonly readers: readonly MemorialReader[];
  /** The 60 hizb, in order. */
  readonly shares: readonly HizbShare[];
  /** The day the last page was read; null while pages remain. */
  readonly completedOn: LocalDate | null;
}

/** The pages of each hizb, as the mushaf's structure gives them (`hizbPageRanges()`). */
export type HizbRanges = readonly HizbPageRange[];

export type PartStatus = 'free' | 'reading' | 'done';

/** A cell of the grid: one juz, or one hizb. */
export interface PartCell {
  readonly status: PartStatus;
  /** Who holds it, in hizb order, each once (two names when a juz is shared). */
  readonly readerIds: readonly ReaderId[];
  /** Its hizb nobody holds yet. */
  readonly freeHizbs: readonly number[];
  readonly firstPage: number;
  readonly lastPage: number;
  readonly pagesRead: number;
  readonly pageCount: number;
}

export interface JuzCell extends PartCell {
  readonly juz: number;
}

export interface HizbCell extends PartCell {
  readonly hizb: number;
}

/** A part a reader holds: a whole juz, or a hizb alone. */
export interface MyPart {
  readonly kind: 'juz' | 'hizb';
  readonly number: number;
  readonly firstPage: number;
  readonly lastPage: number;
  readonly pagesRead: number;
  readonly pageCount: number;
  /** Where to resume: the first page not read yet (the first page once all are read). */
  readonly nextPage: number;
  readonly isDone: boolean;
}

export interface MemorialProgress {
  /** Juz whose two hizb are read. */
  readonly juzDone: number;
  readonly hizbDone: number;
  /** Pages of the mushaf read for the deceased, each counted once. */
  readonly pagesRead: number;
  /** Readers holding at least one part. */
  readonly readerCount: number;
  readonly isComplete: boolean;
}

export interface MemorialCompletion {
  /** Who read, in the order they joined. */
  readonly readerNames: readonly string[];
  /** From the day the khatma was made to the day it was completed, both counted. */
  readonly days: number;
}
