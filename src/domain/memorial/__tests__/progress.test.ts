import { STRUCTURE } from '../../quran/test-support/quran-test-kit';
import { parseLocalDate } from '../../shared/local-date';
import {
  createMemorialKhatma,
  juzCellsOf,
  memorialGardenStep,
  memorialProgressOf,
  myPartsOf,
  readersWhoReadOn,
  completionOf,
  joinMemorialKhatma,
  recordMemorialPage,
  takeHizb,
  takeJuz,
  hizbCellsOf,
  type MemorialKhatma,
} from '../index';

const RANGES = STRUCTURE.hizbPageRanges();
const DAY = parseLocalDate('2026-11-10');
const LATER = parseLocalDate('2026-11-28');
const OMAR = { id: 'omar', name: 'Omar' };
const SARAH = { id: 'sarah', name: 'Sarah' };
const KHADIJA = { id: 'khadija', name: 'Khadija' };

function pagesOf(first: number, last: number): number[] {
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}

function juzRange(juz: number): { first: number; last: number } {
  return {
    first: STRUCTURE.hizbPageRange(juz * 2 - 1).firstPage,
    last: STRUCTURE.hizbPageRange(juz * 2).lastPage,
  };
}

function read(khatma: MemorialKhatma, readerId: string, pages: number[], date = DAY) {
  return pages.reduce(
    (current, page) => recordMemorialPage(current, { readerId, page, date }, RANGES),
    khatma,
  );
}

function family(): MemorialKhatma {
  let khatma = createMemorialKhatma({
    id: 'k1',
    inviteCode: '7GQ2XK',
    deceasedName: 'Abdallah',
    gender: 'male',
    createdOn: DAY,
    creator: OMAR,
  });
  khatma = joinMemorialKhatma(joinMemorialKhatma(khatma, SARAH), KHADIJA);
  return khatma;
}

describe('juz cells (the grid of the 30 juz)', () => {
  it('a juz nobody took is free', () => {
    const cells = juzCellsOf(family(), RANGES);
    expect(cells).toHaveLength(30);
    expect(cells[16]).toMatchObject({ juz: 17, status: 'free', readerIds: [], pagesRead: 0 });
  });

  it('a juz taken and begun is being read, with its pages', () => {
    const { first } = juzRange(1);
    const khatma = read(takeJuz(family(), 1, 'khadija'), 'khadija', pagesOf(first, first + 4));
    expect(juzCellsOf(khatma, RANGES)[0]).toMatchObject({
      status: 'reading',
      readerIds: ['khadija'],
      pagesRead: 5,
      freeHizbs: [],
    });
  });

  it('a juz whose two hizb are read is done', () => {
    const { first, last } = juzRange(2);
    const khatma = read(takeJuz(family(), 2, 'sarah'), 'sarah', pagesOf(first, last));
    const cell = juzCellsOf(khatma, RANGES)[1];
    expect(cell?.status).toBe('done');
    expect(cell?.pagesRead).toBe(cell?.pageCount);
  });

  it('a juz shared by two readers names both and stays taken', () => {
    const khatma = takeHizb(takeHizb(family(), 3, 'sarah'), 4, 'khadija');
    expect(juzCellsOf(khatma, RANGES)[1]).toMatchObject({
      status: 'reading',
      readerIds: ['sarah', 'khadija'],
      freeHizbs: [],
    });
  });

  it('a juz with one hizb taken still has its other hizb free', () => {
    const khatma = takeHizb(family(), 5, 'sarah');
    expect(juzCellsOf(khatma, RANGES)[2]).toMatchObject({
      status: 'reading',
      readerIds: ['sarah'],
      freeHizbs: [6],
    });
  });

  it('the juz 17 runs from page 322 to page 341 (the mockup)', () => {
    expect(juzCellsOf(family(), RANGES)[16]).toMatchObject({ firstPage: 322, lastPage: 341 });
  });

  it('hizb cells are the 60 shares one by one', () => {
    const khatma = takeHizb(family(), 7, 'sarah');
    const cells = hizbCellsOf(khatma, RANGES);
    expect(cells).toHaveLength(60);
    expect(cells[6]).toMatchObject({ hizb: 7, status: 'reading', readerIds: ['sarah'] });
    expect(cells[7]).toMatchObject({ hizb: 8, status: 'free' });
  });
});

describe('progress of the khatma', () => {
  it('counts the juz read, the pages read once each, and the readers holding a part', () => {
    const one = juzRange(1);
    const two = juzRange(2);
    let khatma = takeJuz(takeJuz(takeJuz(family(), 1, 'sarah'), 2, 'khadija'), 3, 'omar');
    khatma = read(khatma, 'sarah', pagesOf(one.first, one.last));
    khatma = read(khatma, 'khadija', pagesOf(two.first, two.first + 2));
    const progress = memorialProgressOf(khatma, RANGES);
    expect(progress.juzDone).toBe(1);
    expect(progress.hizbDone).toBe(2);
    // The page shared by juz 1 and juz 2 is one page of the mushaf.
    const expectedPages = new Set([
      ...pagesOf(one.first, one.last),
      ...pagesOf(two.first, two.first + 2),
    ]).size;
    expect(progress.pagesRead).toBe(expectedPages);
    expect(progress.readerCount).toBe(3);
    expect(progress.isComplete).toBe(false);
  });

  it('a new khatma has read nothing and nobody holds a part', () => {
    expect(memorialProgressOf(family(), RANGES)).toEqual({
      juzDone: 0,
      hizbDone: 0,
      pagesRead: 0,
      readerCount: 0,
      isComplete: false,
    });
  });
});

describe('my part', () => {
  it('is null while I hold nothing', () => {
    expect(myPartsOf(family(), 'omar', RANGES).current).toBeNull();
  });

  it('a juz I hold whole is one part, with where to resume', () => {
    const { first, last } = juzRange(16);
    const khatma = read(takeJuz(family(), 16, 'omar'), 'omar', pagesOf(first, first + 8));
    const { current } = myPartsOf(khatma, 'omar', RANGES);
    expect(current).toEqual({
      kind: 'juz',
      number: 16,
      firstPage: first,
      lastPage: last,
      pagesRead: 9,
      pageCount: last - first + 1,
      nextPage: first + 9,
      isDone: false,
    });
  });

  it('half a juz is a hizb part', () => {
    const khatma = takeHizb(family(), 31, 'omar');
    expect(myPartsOf(khatma, 'omar', RANGES).current).toMatchObject({ kind: 'hizb', number: 31 });
  });

  it('the current part is the first one not done; when all are done, none', () => {
    const one = juzRange(1);
    let khatma = takeJuz(takeJuz(family(), 1, 'omar'), 5, 'omar');
    khatma = read(khatma, 'omar', pagesOf(one.first, one.last));
    const parts = myPartsOf(khatma, 'omar', RANGES);
    expect(parts.all.map((part) => part.number)).toEqual([1, 5]);
    expect(parts.current?.number).toBe(5);
    const five = juzRange(5);
    const allDone = myPartsOf(read(khatma, 'omar', pagesOf(five.first, five.last)), 'omar', RANGES);
    expect(allDone.current).toBeNull();
    expect(allDone.all.every((part) => part.isDone)).toBe(true);
  });

  it('resumes at the first page not read, even after a gap', () => {
    const { first } = juzRange(9);
    const khatma = read(takeJuz(family(), 9, 'omar'), 'omar', [first, first + 2]);
    expect(myPartsOf(khatma, 'omar', RANGES).current?.nextPage).toBe(first + 1);
  });
});

describe('who read today', () => {
  it('names the readers with a page counted on that day, in the order they joined', () => {
    let khatma = takeJuz(takeJuz(family(), 1, 'khadija'), 2, 'sarah');
    khatma = read(khatma, 'khadija', [juzRange(1).first], DAY);
    khatma = read(khatma, 'sarah', [juzRange(2).first + 1], LATER);
    expect(readersWhoReadOn(khatma, LATER)).toEqual(['sarah']);
    expect(readersWhoReadOn(khatma, DAY)).toEqual(['khadija']);
  });
});

describe('completion', () => {
  it('is null until the khatma is complete', () => {
    expect(completionOf(family())).toBeNull();
  });

  it('names who read, in the order they joined, and the days it took', () => {
    let khatma = takeJuz(family(), 1, 'sarah');
    for (let juz = 2; juz <= 30; juz += 1) khatma = takeJuz(khatma, juz, 'omar');
    const one = juzRange(1);
    khatma = read(khatma, 'sarah', pagesOf(one.first, one.last), DAY);
    khatma = read(khatma, 'omar', pagesOf(one.last, 604), LATER);
    expect(completionOf(khatma)).toEqual({ readerNames: ['Omar', 'Sarah'], days: 19 });
  });
});

describe('the memorial garden', () => {
  it('is born at step 8, never bare earth', () => {
    expect(memorialGardenStep(family(), RANGES)).toBe(8);
  });

  it('grows with the pages read and reaches step 60 when the khatma is complete', () => {
    let khatma = takeJuz(family(), 1, 'omar');
    for (let juz = 2; juz <= 30; juz += 1) khatma = takeJuz(khatma, juz, 'omar');
    const half = read(khatma, 'omar', pagesOf(1, 302));
    const step = memorialGardenStep(half, RANGES);
    expect(step).toBeGreaterThan(8);
    expect(step).toBeLessThan(60);
    expect(memorialGardenStep(read(half, 'omar', pagesOf(303, 604)), RANGES)).toBe(60);
  });
});
