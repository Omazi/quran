import {
  completionOf,
  hizbCellsOf,
  juzCellsOf,
  memorialGardenStep,
  memorialProgressOf,
  myPartsOf,
  readersWhoReadOn,
  type HizbRanges,
  type MemorialKhatma,
  type MyPart,
  type PartCell,
  type PartStatus,
  type ReaderId,
} from '@/domain/memorial';
import type { Gender } from '@/domain/shared/gender';
import type { LocalDate } from '@/domain/shared/local-date';
import type { RingPart, TileReader } from '@/ui';

/** A reader as the screens draw them: a name, its initial, a colour. */
export interface MemorialPerson {
  readonly id: ReaderId;
  readonly name: string;
  readonly initial: string;
  readonly isSelf: boolean;
  readonly avatar: TileReader;
}

export function personOf(
  khatma: MemorialKhatma,
  readerId: ReaderId,
  selfId: ReaderId,
): MemorialPerson {
  const index = khatma.readers.findIndex((reader) => reader.id === readerId);
  const name = khatma.readers[index]?.name ?? '';
  const initial = [...name][0]?.toLocaleUpperCase() ?? '·';
  const isSelf = readerId === selfId;
  return {
    id: readerId,
    name,
    initial,
    isSelf,
    // The person using the app in the app's own green (accueil.png); relatives by their place.
    avatar: { initial, color: isSelf ? 'self' : Math.max(0, index) },
  };
}

export interface MemorialCompletionModel {
  /** The names of who read, the person using the app last (`null` stands for "toi"). */
  readonly names: readonly (string | null)[];
  readonly days: number;
}

export interface KhatmaModel {
  readonly id: string;
  readonly name: string;
  readonly gender: Gender;
  readonly ring: readonly RingPart[];
  readonly juzDone: number;
  readonly pagesRead: number;
  /** Everyone in the khatma, the person using the app included. */
  readonly relatives: number;
  readonly readToday: readonly MemorialPerson[];
  /** The part to read now; null when I hold none, or all mine are read. */
  readonly myPart: MyPart | null;
  readonly holdsAPart: boolean;
  readonly hasFreePart: boolean;
  readonly gardenStep: number;
  readonly completion: MemorialCompletionModel | null;
}

function ringPartOf(cell: PartCell): RingPart {
  return {
    status: cell.status,
    fraction: cell.pageCount === 0 ? 0 : cell.pagesRead / cell.pageCount,
  };
}

/** Everything the khatma's screen shows, from the khatma, the day and who is looking. */
export function khatmaModel(
  khatma: MemorialKhatma,
  selfId: ReaderId,
  today: LocalDate,
  ranges: HizbRanges,
): KhatmaModel {
  const cells = juzCellsOf(khatma, ranges);
  const progress = memorialProgressOf(khatma, ranges);
  const parts = myPartsOf(khatma, selfId, ranges);
  const completion = completionOf(khatma);
  const selfName = khatma.readers.find((reader) => reader.id === selfId)?.name ?? null;
  return {
    id: khatma.id,
    name: khatma.deceased.name,
    gender: khatma.deceased.gender,
    ring: cells.map(ringPartOf),
    juzDone: progress.juzDone,
    pagesRead: progress.pagesRead,
    relatives: khatma.readers.length,
    readToday: readersWhoReadOn(khatma, today).map((id) => personOf(khatma, id, selfId)),
    myPart: parts.current,
    holdsAPart: parts.all.length > 0,
    hasFreePart: khatma.shares.some((share) => share.readerId === null),
    gardenStep: memorialGardenStep(khatma, ranges),
    completion:
      completion === null
        ? null
        : {
            names: [
              ...completion.readerNames.filter((name) => name !== selfName),
              ...(selfName !== null && completion.readerNames.includes(selfName) ? [null] : []),
            ],
            days: completion.days,
          },
  };
}

export type GridMode = 'juz' | 'hizb';

/** A cell of the grid as the screen draws it. */
export interface CellModel {
  readonly kind: GridMode;
  readonly number: number;
  readonly status: PartStatus;
  readonly readers: readonly MemorialPerson[];
  readonly fraction: number;
  readonly pagesRead: number;
  readonly pageCount: number;
  readonly firstPage: number;
  readonly lastPage: number;
  /** Some of it is free: it can be chosen. */
  readonly canTake: boolean;
  /** Part of it is held, part is free (a juz half taken). */
  readonly isPartlyFree: boolean;
}

/** The cells of the grid, by juz or by hizb. */
export function gridModel(
  khatma: MemorialKhatma,
  selfId: ReaderId,
  mode: GridMode,
  ranges: HizbRanges,
): readonly CellModel[] {
  const isOpen = khatma.completedOn === null;
  const cells: readonly (PartCell & { readonly number: number })[] =
    mode === 'juz'
      ? juzCellsOf(khatma, ranges).map((cell) => ({ ...cell, number: cell.juz }))
      : hizbCellsOf(khatma, ranges).map((cell) => ({ ...cell, number: cell.hizb }));
  return cells.map((cell) => ({
    kind: mode,
    number: cell.number,
    status: cell.status,
    readers: cell.readerIds.map((id) => personOf(khatma, id, selfId)),
    fraction: ringPartOf(cell).fraction,
    pagesRead: cell.pagesRead,
    pageCount: cell.pageCount,
    firstPage: cell.firstPage,
    lastPage: cell.lastPage,
    canTake: isOpen && cell.freeHizbs.length > 0,
    isPartlyFree: cell.freeHizbs.length > 0 && cell.readerIds.length > 0,
  }));
}

/** The part a grid opens on: the first one free, or none. */
export function firstFreeCell(cells: readonly CellModel[]): number | null {
  return cells.find((cell) => cell.canTake && cell.readers.length === 0)?.number ?? null;
}
