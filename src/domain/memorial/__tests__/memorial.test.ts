import { STRUCTURE } from '../../quran/test-support/quran-test-kit';
import { parseLocalDate } from '../../shared/local-date';
import {
  MemorialRefusalError,
  createMemorialKhatma,
  joinMemorialKhatma,
  parseMemorialKhatmas,
  recordMemorialPage,
  serializeMemorialKhatmas,
  takeHizb,
  takeJuz,
  type MemorialKhatma,
} from '../index';

const RANGES = STRUCTURE.hizbPageRanges();
const DAY = parseLocalDate('2026-11-10');
const NEXT_DAY = parseLocalDate('2026-11-11');
const OMAR = { id: 'omar', name: 'Omar' };
const SARAH = { id: 'sarah', name: 'Sarah' };

function newKhatma(): MemorialKhatma {
  return createMemorialKhatma({
    id: 'k1',
    inviteCode: '7GQ2XK',
    deceasedName: '  Abdallah ',
    gender: 'male',
    createdOn: DAY,
    creator: OMAR,
  });
}

/** Every page of a hizb, in order. */
function pagesOfHizb(hizb: number): number[] {
  const range = STRUCTURE.hizbPageRange(hizb);
  return Array.from(
    { length: range.lastPage - range.firstPage + 1 },
    (_, index) => range.firstPage + index,
  );
}

function readAll(khatma: MemorialKhatma, readerId: string, pages: number[], date = DAY) {
  return pages.reduce(
    (current, page) => recordMemorialPage(current, { readerId, page, date }, RANGES),
    khatma,
  );
}

describe('createMemorialKhatma', () => {
  it('starts with the 60 hizb free, the creator as the only reader, and not complete', () => {
    const khatma = newKhatma();
    expect(khatma.deceased).toEqual({ name: 'Abdallah', gender: 'male' });
    expect(khatma.shares).toHaveLength(60);
    expect(khatma.shares.every((share) => share.readerId === null)).toBe(true);
    expect(khatma.shares.map((share) => share.hizb)).toEqual(
      Array.from({ length: 60 }, (_, i) => i + 1),
    );
    expect(khatma.readers).toEqual([OMAR]);
    expect(khatma.completedOn).toBeNull();
  });

  it('collapses the spaces inside the name', () => {
    const khatma = createMemorialKhatma({
      id: 'k',
      inviteCode: '7GQ2XK',
      deceasedName: 'Abd   al-Rahman',
      gender: 'male',
      createdOn: DAY,
      creator: OMAR,
    });
    expect(khatma.deceased.name).toBe('Abd al-Rahman');
  });

  it.each([
    ['', 'name-empty'],
    ['   ', 'name-empty'],
    ['x'.repeat(41), 'name-too-long'],
  ])('refuses the name %j (%s)', (deceasedName, reason) => {
    expect(() =>
      createMemorialKhatma({
        id: 'k',
        inviteCode: '7GQ2XK',
        deceasedName,
        gender: 'female',
        createdOn: DAY,
        creator: OMAR,
      }),
    ).toThrow(expect.objectContaining({ reason }));
  });

  it('accepts a name of exactly 40 characters', () => {
    const name = 'x'.repeat(40);
    expect(
      createMemorialKhatma({
        id: 'k',
        inviteCode: '7GQ2XK',
        deceasedName: name,
        gender: 'female',
        createdOn: DAY,
        creator: OMAR,
      }).deceased.name,
    ).toBe(name);
  });

  it.each(['7GQ2X', '7GQ2XKK', '7gq2xk', 'OOOOOO', '111111'])(
    'refuses the invitation code %j',
    (inviteCode) => {
      expect(() =>
        createMemorialKhatma({
          id: 'k',
          inviteCode,
          deceasedName: 'Abdallah',
          gender: 'male',
          createdOn: DAY,
          creator: OMAR,
        }),
      ).toThrow(RangeError);
    },
  );
});

describe('joinMemorialKhatma', () => {
  it('adds a reader once', () => {
    const joined = joinMemorialKhatma(newKhatma(), SARAH);
    expect(joined.readers).toEqual([OMAR, SARAH]);
    expect(joinMemorialKhatma(joined, SARAH)).toBe(joined);
  });

  it('refuses a reader without a name', () => {
    expect(() => joinMemorialKhatma(newKhatma(), { id: 'x', name: ' ' })).toThrow(
      expect.objectContaining({ reason: 'name-empty' }),
    );
  });
});

describe('taking a part', () => {
  it('a juz is its two hizb', () => {
    const khatma = takeJuz(newKhatma(), 17, 'omar');
    expect(khatma.shares[32]?.readerId).toBe('omar');
    expect(khatma.shares[33]?.readerId).toBe('omar');
    expect(khatma.shares.filter((share) => share.readerId !== null)).toHaveLength(2);
  });

  it('taking a juz already mine changes nothing', () => {
    const khatma = takeJuz(newKhatma(), 17, 'omar');
    expect(takeJuz(khatma, 17, 'omar')).toBe(khatma);
  });

  it('taking a juz half held by another reader takes only its free hizb', () => {
    const khatma = takeHizb(joinMemorialKhatma(newKhatma(), SARAH), 33, 'sarah');
    const taken = takeJuz(khatma, 17, 'omar');
    expect(taken.shares[32]?.readerId).toBe('sarah');
    expect(taken.shares[33]?.readerId).toBe('omar');
  });

  it('refuses a juz whose two hizb are held by others', () => {
    const khatma = takeJuz(joinMemorialKhatma(newKhatma(), SARAH), 17, 'sarah');
    expect(() => takeJuz(khatma, 17, 'omar')).toThrow(
      expect.objectContaining({ reason: 'part-taken' }),
    );
    expect(() => takeHizb(khatma, 33, 'omar')).toThrow(MemorialRefusalError);
  });

  it('a reader may hold several parts', () => {
    const khatma = takeJuz(takeJuz(newKhatma(), 2, 'omar'), 3, 'omar');
    expect(khatma.shares.filter((share) => share.readerId === 'omar')).toHaveLength(4);
  });

  it('refuses someone who is not a reader of the khatma', () => {
    expect(() => takeJuz(newKhatma(), 1, 'stranger')).toThrow(
      expect.objectContaining({ reason: 'not-a-reader' }),
    );
  });

  it.each([0, 31, 1.5, Number.NaN])('refuses juz %p', (juz) => {
    expect(() => takeJuz(newKhatma(), juz, 'omar')).toThrow(RangeError);
  });

  it.each([0, 61, 2.5])('refuses hizb %p', (hizb) => {
    expect(() => takeHizb(newKhatma(), hizb, 'omar')).toThrow(RangeError);
  });

  it('refuses to take a part once the khatma is complete', () => {
    let khatma = newKhatma();
    for (let juz = 1; juz <= 30; juz += 1) khatma = takeJuz(khatma, juz, 'omar');
    khatma = readAll(
      khatma,
      'omar',
      Array.from({ length: 604 }, (_, i) => i + 1),
    );
    expect(() => takeHizb(khatma, 1, 'omar')).toThrow(
      expect.objectContaining({ reason: 'khatma-complete' }),
    );
  });
});

describe('recordMemorialPage', () => {
  it('counts a page of my part once, on the day it was read', () => {
    const page = STRUCTURE.hizbPageRange(33).firstPage + 2;
    const khatma = takeJuz(newKhatma(), 17, 'omar');
    const once = recordMemorialPage(khatma, { readerId: 'omar', page, date: DAY }, RANGES);
    expect(once.shares[32]?.pagesRead).toEqual([page]);
    expect(once.shares[32]?.lastReadOn).toBe(DAY);
    const twice = recordMemorialPage(once, { readerId: 'omar', page, date: NEXT_DAY }, RANGES);
    expect(twice.shares[32]?.pagesRead).toEqual([page]);
    // Reading the same page again is not a new page: the day it was read stays.
    expect(twice).toBe(once);
  });

  it('a page outside my parts does not count', () => {
    const khatma = takeJuz(newKhatma(), 17, 'omar');
    expect(recordMemorialPage(khatma, { readerId: 'omar', page: 1, date: DAY }, RANGES)).toBe(
      khatma,
    );
  });

  it("a page of someone else's part does not count for me", () => {
    const khatma = takeJuz(joinMemorialKhatma(newKhatma(), SARAH), 17, 'sarah');
    const page = STRUCTURE.hizbPageRange(33).firstPage;
    expect(recordMemorialPage(khatma, { readerId: 'omar', page, date: DAY }, RANGES)).toBe(khatma);
  });

  it('a page shared by two of my hizb counts for both', () => {
    const shared = STRUCTURE.hizbPageRange(1).lastPage;
    expect(STRUCTURE.hizbPageRange(2).firstPage).toBe(shared);
    const khatma = takeJuz(newKhatma(), 1, 'omar');
    const after = recordMemorialPage(khatma, { readerId: 'omar', page: shared, date: DAY }, RANGES);
    expect(after.shares[0]?.pagesRead).toEqual([shared]);
    expect(after.shares[1]?.pagesRead).toEqual([shared]);
  });

  it('the last page of the last part completes the khatma on that day', () => {
    let khatma = joinMemorialKhatma(newKhatma(), SARAH);
    for (let juz = 1; juz <= 30; juz += 1) {
      khatma = takeJuz(khatma, juz, juz % 2 === 0 ? 'sarah' : 'omar');
    }
    for (let hizb = 1; hizb <= 60; hizb += 1) {
      const reader = Math.ceil(hizb / 2) % 2 === 0 ? 'sarah' : 'omar';
      khatma = readAll(khatma, reader, pagesOfHizb(hizb).slice(0, -1));
    }
    expect(khatma.completedOn).toBeNull();
    for (let hizb = 1; hizb < 60; hizb += 1) {
      const reader = Math.ceil(hizb / 2) % 2 === 0 ? 'sarah' : 'omar';
      khatma = readAll(khatma, reader, pagesOfHizb(hizb).slice(-1));
    }
    expect(khatma.completedOn).toBeNull();
    khatma = readAll(khatma, 'sarah', [604], NEXT_DAY);
    expect(khatma.completedOn).toBe(NEXT_DAY);
  });

  it('refuses a page that does not exist', () => {
    const khatma = takeJuz(newKhatma(), 1, 'omar');
    expect(() =>
      recordMemorialPage(khatma, { readerId: 'omar', page: 605, date: DAY }, RANGES),
    ).toThrow(RangeError);
  });

  it('refuses ranges that are not the 60 hizb', () => {
    expect(() =>
      recordMemorialPage(newKhatma(), { readerId: 'omar', page: 1, date: DAY }, RANGES.slice(1)),
    ).toThrow(RangeError);
  });
});

describe('stored khatmas', () => {
  it('read back what was written', () => {
    const khatma = recordMemorialPage(
      takeJuz(joinMemorialKhatma(newKhatma(), SARAH), 1, 'sarah'),
      { readerId: 'sarah', page: 2, date: DAY },
      RANGES,
    );
    expect(parseMemorialKhatmas(serializeMemorialKhatmas([khatma]))).toEqual([khatma]);
  });

  it('nothing stored is no khatma', () => {
    expect(parseMemorialKhatmas(null)).toEqual([]);
  });

  it.each([
    'not json',
    '{"version":1}',
    '{"version":99,"khatmas":[]}',
    '{"version":1,"khatmas":[{"id":"k"}]}',
  ])('refuses damaged data %j', (raw) => {
    expect(() => parseMemorialKhatmas(raw)).toThrow();
  });

  it('refuses a share held by someone who is not a reader', () => {
    const khatma = takeJuz(newKhatma(), 1, 'omar');
    const raw = JSON.parse(serializeMemorialKhatmas([khatma])) as {
      khatmas: { shares: { readerId: string | null }[] }[];
    };
    const first = raw.khatmas[0]?.shares[0];
    if (first !== undefined) first.readerId = 'ghost';
    expect(() => parseMemorialKhatmas(JSON.stringify(raw))).toThrow(RangeError);
  });
});
