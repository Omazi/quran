import {
  buildListeningQueue,
  nextItemIndex,
  previousVerseIndex,
  startIndexFor,
  type ListeningItem,
  type VerseCounts,
} from '..';

/** Verse counts of the real mushaf for the surahs used here; any other surah has 7 verses. */
const COUNTS: Record<number, number> = { 1: 7, 2: 286, 8: 75, 9: 129, 10: 109, 112: 4, 113: 5 };
const verseCountOf: VerseCounts = (surah) => COUNTS[surah] ?? 7;

const describeItem = (item: ListeningItem) =>
  item.kind === 'basmala' ? `basmala ${item.surah}` : `${item.verse.surah}:${item.verse.verse}`;

describe('rule 4 — the queue goes verse by verse, with the basmala before verse 1', () => {
  it('plays a passage inside one surah verse by verse', () => {
    const queue = buildListeningQueue(
      { surah: 18, verse: 3 },
      { surah: 18, verse: 5 },
      verseCountOf,
    );
    expect(queue.map(describeItem)).toEqual(['18:3', '18:4', '18:5']);
    expect(queue.every((item) => item.kind === 'verse' && item.recording === item.verse)).toBe(
      true,
    );
  });

  it('crosses into the next surah and puts its basmala first, played from 1:1', () => {
    const queue = buildListeningQueue(
      { surah: 112, verse: 4 },
      { surah: 113, verse: 1 },
      verseCountOf,
    );
    expect(queue.map(describeItem)).toEqual(['112:4', 'basmala 113', '113:1']);
    expect(queue[1]?.recording).toEqual({ surah: 1, verse: 1 });
  });

  it('has no basmala before Al-Fatiha (its verse 1 is the basmala) nor before At-Tawba', () => {
    const fatiha = buildListeningQueue(
      { surah: 1, verse: 1 },
      { surah: 1, verse: 2 },
      verseCountOf,
    );
    expect(fatiha.map(describeItem)).toEqual(['1:1', '1:2']);
    const tawba = buildListeningQueue(
      { surah: 8, verse: 75 },
      { surah: 9, verse: 1 },
      verseCountOf,
    );
    expect(tawba.map(describeItem)).toEqual(['8:75', '9:1']);
  });

  it('holds one verse when from and to are the same verse', () => {
    const queue = buildListeningQueue(
      { surah: 2, verse: 255 },
      { surah: 2, verse: 255 },
      verseCountOf,
    );
    expect(queue.map(describeItem)).toEqual(['2:255']);
  });

  it('holds the whole Quran: 6236 verses and 112 basmalas', () => {
    const quranCounts: VerseCounts = (surah) => FULL_COUNTS[surah - 1] ?? 0;
    const queue = buildListeningQueue(
      { surah: 1, verse: 1 },
      { surah: 114, verse: 6 },
      quranCounts,
    );
    expect(queue.filter((item) => item.kind === 'verse')).toHaveLength(6236);
    expect(queue.filter((item) => item.kind === 'basmala')).toHaveLength(112);
  });

  it('refuses from after to, and a verse that does not exist', () => {
    expect(() =>
      buildListeningQueue({ surah: 2, verse: 5 }, { surah: 2, verse: 4 }, verseCountOf),
    ).toThrow(RangeError);
    expect(() =>
      buildListeningQueue({ surah: 1, verse: 8 }, { surah: 2, verse: 1 }, verseCountOf),
    ).toThrow(RangeError);
    expect(() =>
      buildListeningQueue({ surah: 1, verse: 0 }, { surah: 1, verse: 2 }, verseCountOf),
    ).toThrow(RangeError);
    expect(() =>
      buildListeningQueue({ surah: 1, verse: 1 }, { surah: 115, verse: 1 }, verseCountOf),
    ).toThrow(RangeError);
  });
});

describe('rule 5 — start, next, previous', () => {
  const queue = buildListeningQueue(
    { surah: 112, verse: 3 },
    { surah: 113, verse: 2 },
    verseCountOf,
  );
  // 0: 112:3, 1: 112:4, 2: basmala 113, 3: 113:1, 4: 113:2

  it('starts verse 1 of a surah with its basmala', () => {
    expect(startIndexFor(queue, { surah: 113, verse: 1 })).toBe(2);
    expect(startIndexFor(queue, { surah: 112, verse: 4 })).toBe(1);
  });

  it('refuses to start from a verse outside the queue', () => {
    expect(() => startIndexFor(queue, { surah: 18, verse: 10 })).toThrow(RangeError);
  });

  it('goes to the next item, basmala included, and stops at the end', () => {
    expect(nextItemIndex(queue, 1)).toBe(2);
    expect(nextItemIndex(queue, 2)).toBe(3);
    expect(nextItemIndex(queue, 4)).toBeNull();
  });

  it('goes back to the verse before, skipping the basmala, and stops at the start', () => {
    expect(previousVerseIndex(queue, 3)).toBe(1);
    expect(previousVerseIndex(queue, 2)).toBe(1);
    expect(previousVerseIndex(queue, 0)).toBeNull();
  });

  it('refuses an index outside the queue', () => {
    expect(() => nextItemIndex(queue, 5)).toThrow(RangeError);
    expect(() => previousVerseIndex(queue, -1)).toThrow(RangeError);
  });
});

const FULL_COUNTS = [
  7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135, 112,
  78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53, 89, 59, 37,
  35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12, 12, 30, 52, 52,
  44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8,
  8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6,
];
