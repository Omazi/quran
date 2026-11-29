import {
  createMemorialKhatma,
  joinMemorialKhatma,
  recordMemorialPage,
  takeJuz,
  type HizbRanges,
  type MemorialKhatma,
  type MemorialReader,
} from '@/domain/memorial';
import { addDays, type LocalDate } from '@/domain/shared/local-date';

/** The demonstration khatma under way, and the completed one (D59; Proches' pattern, D33). */
export const DEMO_MEMORIAL_ID = 'demo-abdallah';
export const DEMO_COMPLETED_MEMORIAL_ID = 'demo-abdallah-complete';

/** The relatives of the demonstration, after the person using the app (the mockup's twelve). */
const RELATIVES = [
  'Khadija',
  'Mostapha',
  'Sarah',
  'Ibrahim',
  'Amina',
  'Youssef',
  'Hamza',
  'Meryem',
  'Zakaria',
  'Nour',
  'Taghread',
] as const;

type Relative = (typeof RELATIVES)[number] | 'self';

/**
 * Who reads which juz, and how far, in the khatma under way: the grid of the approved mockup
 * (screen 3). `pages`: pages read from the start of the juz; `all` for a juz read to its end;
 * `today`: its last page was read today.
 */
const UNDER_WAY: Readonly<
  Record<number, { who: Relative; pages: number | 'all'; today?: boolean }>
> = {
  1: { who: 'Khadija', pages: 'all' },
  2: { who: 'Mostapha', pages: 'all' },
  3: { who: 'Mostapha', pages: 6 },
  4: { who: 'Sarah', pages: 'all', today: true },
  5: { who: 'Ibrahim', pages: 4, today: true },
  6: { who: 'Amina', pages: 3 },
  7: { who: 'Youssef', pages: 8 },
  8: { who: 'Hamza', pages: 2 },
  9: { who: 'Meryem', pages: 5 },
  10: { who: 'Mostapha', pages: 3 },
  13: { who: 'Taghread', pages: 'all', today: true },
  14: { who: 'Khadija', pages: 7 },
  15: { who: 'self', pages: 'all' },
  16: { who: 'self', pages: 9 },
  18: { who: 'Ibrahim', pages: 6 },
  21: { who: 'Hamza', pages: 7 },
  23: { who: 'Meryem', pages: 4 },
  24: { who: 'Zakaria', pages: 9 },
  26: { who: 'Khadija', pages: 2 },
};

function idOf(who: Relative, self: MemorialReader): string {
  return who === 'self' ? self.id : `demo-${who.toLowerCase()}`;
}

function withRelatives(khatma: MemorialKhatma): MemorialKhatma {
  return RELATIVES.reduce(
    (current, name) => joinMemorialKhatma(current, { id: `demo-${name.toLowerCase()}`, name }),
    khatma,
  );
}

function juzPages(juz: number, ranges: HizbRanges): { first: number; last: number } {
  const first = ranges[juz * 2 - 2]?.firstPage;
  const last = ranges[juz * 2 - 1]?.lastPage;
  if (first === undefined || last === undefined) throw new RangeError(`No pages for juz ${juz}`);
  return { first, last };
}

function readPages(
  khatma: MemorialKhatma,
  readerId: string,
  first: number,
  last: number,
  date: LocalDate,
  ranges: HizbRanges,
): MemorialKhatma {
  let current = khatma;
  for (let page = first; page <= last; page += 1) {
    current = recordMemorialPage(current, { readerId, page, date }, ranges);
  }
  return current;
}

export interface DemoMemorialOptions {
  readonly today: LocalDate;
  /** The person using the app, who reads juz 15 and 16 in the demonstration. */
  readonly self: MemorialReader;
  readonly ranges: HizbRanges;
}

/**
 * The two khatmas of the demonstration, for Abdallah, made by the domain's own functions so they
 * obey its rules: one under way (the mockup's grid), one completed today in 19 days by the twelve.
 * The same day always gives the same data.
 */
export function createDemoMemorialKhatmas({
  today,
  self,
  ranges,
}: DemoMemorialOptions): readonly MemorialKhatma[] {
  const base = (id: string, inviteCode: string, daysAgo: number) =>
    withRelatives(
      createMemorialKhatma({
        id,
        inviteCode,
        deceasedName: 'Abdallah',
        gender: 'male',
        createdOn: addDays(today, -daysAgo),
        creator: self,
      }),
    );

  let underWay = base(DEMO_MEMORIAL_ID, '7GQ2XK', 12);
  for (const [key, part] of Object.entries(UNDER_WAY)) {
    const juz = Number(key);
    const readerId = idOf(part.who, self);
    underWay = takeJuz(underWay, juz, readerId);
    const { first, last } = juzPages(juz, ranges);
    const end = part.pages === 'all' ? last : first + part.pages - 1;
    underWay = readPages(
      underWay,
      readerId,
      first,
      end - 1,
      addDays(today, -(juz % 5) - 1),
      ranges,
    );
    underWay = readPages(
      underWay,
      readerId,
      end,
      end,
      part.today === true ? today : addDays(today, -1),
      ranges,
    );
  }

  let complete = base(DEMO_COMPLETED_MEMORIAL_ID, '7GQ2XM', 18);
  const order: readonly Relative[] = [...RELATIVES, 'self'];
  for (let juz = 1; juz <= 30; juz += 1) {
    const readerId = idOf(order[(juz - 1) % order.length] ?? 'self', self);
    complete = takeJuz(complete, juz, readerId);
    const { first, last } = juzPages(juz, ranges);
    complete = readPages(
      complete,
      readerId,
      first,
      last,
      addDays(today, -Math.floor((30 - juz) / 2)),
      ranges,
    );
  }
  return [underWay, complete];
}
