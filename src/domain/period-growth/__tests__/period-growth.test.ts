import { HIZB_PAGE_RANGES } from '@/domain/khatm/__fixtures__/hizb-page-ranges';
import { day } from '@/domain/khatm/__fixtures__/journal-builders';
import { EMPTY_JOURNAL, recordPageRead, type ReadingJournal } from '@/domain/khatm';
import { addDays, type LocalDate } from '@/domain/shared/local-date';

import { gardenOnEvening, getPeriodGrowth } from '..';

/** Pages `from`..`to` read on `date`, in order, in the khatma in progress. */
function read(journal: ReadingJournal, from: number, to: number, date: LocalDate): ReadingJournal {
  let next = journal;
  for (let page = from; page <= to; page += 1) next = recordPageRead(next, { page, date });
  return next;
}

// The fixture's hizb h covers pages 1 + 10 (h - 1) to 1 + 10 h: hizb 18 ends on page 181,
// hizb 24 on page 241, hizb 25 is 241..251.
const MONDAY = day('2026-11-30');
const SUNDAY = day('2026-12-06');

/** Up to page 181 before the week (18 hizb), then pages 182..241 over the week, 10 a day. */
function demoWeek(): ReadingJournal {
  let journal = read(EMPTY_JOURNAL, 1, 181, day('2026-11-01'));
  let page = 182;
  for (let offset = 0; offset < 7 && page <= 241; offset += 1) {
    const last = Math.min(241, page + 9);
    journal = read(journal, page, last, addDays(MONDAY, offset));
    page = last + 1;
  }
  return journal;
}

describe('getPeriodGrowth › what the period grew', () => {
  it('names the elements whose hizb ended in the period, oldest first: hizb 19 to 24', () => {
    const growth = getPeriodGrowth({
      journal: demoWeek(),
      hizbPageRanges: HIZB_PAGE_RANGES,
      khatm: 1,
      from: MONDAY,
      to: SUNDAY,
    });
    expect(growth.arrivals.map((arrival) => arrival.element.id)).toEqual([
      'tree-9',
      'fountain',
      'tree-10',
      'flowers-4',
      'tree-11',
      'springs',
    ]);
    expect(growth.arrivals.map((arrival) => arrival.element.kind)).toEqual([
      'olive',
      'fountain',
      'fig',
      'flowers',
      'cypress',
      'springs',
    ]);
    // Hizb 20 (pages 191..201) ends with page 201, read on Tuesday.
    expect(growth.arrivals[1]).toMatchObject({ step: 20, date: day('2026-12-01') });
  });

  it('leaves out a hizb that ended before the period', () => {
    const growth = getPeriodGrowth({
      journal: demoWeek(),
      hizbPageRanges: HIZB_PAGE_RANGES,
      khatm: 1,
      from: day('2026-12-02'),
      to: day('2026-12-02'),
    });
    expect(growth.arrivals.map((arrival) => arrival.element.kind)).toEqual(['fig']);
  });

  it('dates a hizb by its last page read, whatever the order the pages were read in', () => {
    // Pages 2..11 on the 1st, page 1 a week later: hizb 1 ends on the 8th.
    let journal = read(EMPTY_JOURNAL, 2, 11, day('2026-12-01'));
    journal = read(journal, 1, 1, day('2026-12-08'));
    const before = getPeriodGrowth({
      journal,
      hizbPageRanges: HIZB_PAGE_RANGES,
      khatm: 1,
      from: day('2026-12-01'),
      to: day('2026-12-07'),
    });
    expect(before.arrivals).toEqual([]);
    const after = getPeriodGrowth({
      journal,
      hizbPageRanges: HIZB_PAGE_RANGES,
      khatm: 1,
      from: day('2026-12-08'),
      to: day('2026-12-08'),
    });
    expect(after.arrivals.map((arrival) => arrival.element.id)).toEqual(['channels']);
  });

  it('gives each hizb ended its step of the garden in the order they ended, not by their number', () => {
    // Hizb 2 (11..21) ends first, then hizb 1: the garden's first step is still the channels.
    let journal = read(EMPTY_JOURNAL, 11, 21, day('2026-12-01'));
    journal = read(journal, 1, 10, day('2026-12-02'));
    const growth = getPeriodGrowth({
      journal,
      hizbPageRanges: HIZB_PAGE_RANGES,
      khatm: 1,
      from: day('2026-12-01'),
      to: day('2026-12-02'),
    });
    expect(growth.arrivals.map((arrival) => [arrival.step, arrival.element.id])).toEqual([
      [1, 'channels'],
      [2, 'tree-1'],
    ]);
  });

  it('says what waits next and how many pages are left: the orange tree, 10 pages', () => {
    const growth = getPeriodGrowth({
      journal: demoWeek(),
      hizbPageRanges: HIZB_PAGE_RANGES,
      khatm: 1,
      from: MONDAY,
      to: SUNDAY,
    });
    // Hizb 25 is pages 241..251 (11 pages); page 241 is read.
    expect(growth.next?.element.kind).toBe('orange');
    expect(growth.next?.pagesLeft).toBe(10);
  });

  it('waits for the channels, all the pages of hizb 1, before anything is read', () => {
    const growth = getPeriodGrowth({
      journal: EMPTY_JOURNAL,
      hizbPageRanges: HIZB_PAGE_RANGES,
      khatm: 1,
      from: MONDAY,
      to: SUNDAY,
    });
    expect(growth.arrivals).toEqual([]);
    expect(growth.next).toEqual({
      element: expect.objectContaining({ id: 'channels' }),
      pagesLeft: 11,
    });
  });

  it('has nothing left to wait for once the khatma is complete', () => {
    const journal = read(EMPTY_JOURNAL, 1, 604, MONDAY);
    const growth = getPeriodGrowth({
      journal,
      hizbPageRanges: HIZB_PAGE_RANGES,
      khatm: 1,
      from: MONDAY,
      to: MONDAY,
    });
    expect(growth.next).toBeNull();
    expect(growth.arrivals).toHaveLength(60);
    expect(growth.arrivals[59]?.element.id).toBe('full-bloom');
  });

  it('counts only the khatma asked for', () => {
    let journal = read(EMPTY_JOURNAL, 1, 604, day('2026-11-01'));
    journal = read(journal, 1, 11, MONDAY);
    const growth = getPeriodGrowth({
      journal,
      hizbPageRanges: HIZB_PAGE_RANGES,
      khatm: 2,
      from: day('2026-11-01'),
      to: SUNDAY,
    });
    expect(growth.arrivals.map((arrival) => arrival.element.id)).toEqual(['channels']);
  });

  it('refuses a period that ends before it starts', () => {
    expect(() =>
      getPeriodGrowth({
        journal: EMPTY_JOURNAL,
        hizbPageRanges: HIZB_PAGE_RANGES,
        khatm: 1,
        from: SUNDAY,
        to: MONDAY,
      }),
    ).toThrow(RangeError);
  });
});

describe('gardenOnEvening › the garden as it was that evening', () => {
  it('counts the hizb ended by the end of that day, and the pages of the one growing', () => {
    // Tuesday evening: pages up to 201, hizb 20 just ended, hizb 21 (201..211) has page 201.
    expect(
      gardenOnEvening({
        journal: demoWeek(),
        hizbPageRanges: HIZB_PAGE_RANGES,
        khatm: 1,
        day: day('2026-12-01'),
      }),
    ).toEqual({ hizbDone: 20, pagesInHizb: 1 });
  });

  it('is the bare earth before the first page', () => {
    expect(
      gardenOnEvening({
        journal: demoWeek(),
        hizbPageRanges: HIZB_PAGE_RANGES,
        khatm: 1,
        day: day('2026-10-31'),
      }),
    ).toEqual({ hizbDone: 0, pagesInHizb: 0 });
  });
});
