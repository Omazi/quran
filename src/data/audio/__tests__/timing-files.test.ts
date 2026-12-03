import structureData from '../../../../assets/data/structure.json';
import { readyReciters } from '@/domain/audio';

import { TIMING_FILES } from '../timing-files.generated';
import { loadSurahTimings } from '../word-timings-source';

const verseCountOf = (surah: number): number => {
  const entry = structureData.surahs[surah - 1];
  if (entry === undefined) throw new RangeError(`No surah ${surah}`);
  return entry.verseCount;
};

describe('rule 7 — the timing files of the app', () => {
  it('has the 114 files of every reciter followed word by word, and of no other', () => {
    const timed = readyReciters().filter(({ wordTimings }) => wordTimings !== null);
    expect(Object.keys(TIMING_FILES).sort()).toEqual(timed.map(({ id }) => id).sort());
    for (const { id } of timed) expect(TIMING_FILES[id]).toHaveLength(114);
  });

  it('reads every file without an error, verse counts of the mushaf included', () => {
    let timedVerses = 0;
    for (const reciterId of Object.keys(TIMING_FILES) as (keyof typeof TIMING_FILES)[]) {
      for (let surah = 1; surah <= 114; surah += 1) {
        const timings = loadSurahTimings(reciterId, surah, verseCountOf(surah));
        timedVerses += timings?.verses.filter((runs) => runs.length > 0).length ?? 0;
      }
    }
    // 6 reciters × 6,236 verses, less the one verse quran-align left without segments (12:76,
    // Saud Al-Shuraim).
    expect(timedVerses).toBe(6 * 6236 - 1);
  });

  it('gives null for a reciter without word timings', () => {
    expect(loadSurahTimings('saad-al-ghamdi', 1, 7)).toBeNull();
  });

  it('refuses a surah out of the Quran', () => {
    expect(() => loadSurahTimings('mishary-alafasy', 115, 1)).toThrow(RangeError);
  });
});
