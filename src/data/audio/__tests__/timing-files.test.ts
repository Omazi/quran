import structureData from '../../../../assets/data/structure.json';
import { followAt, readyReciters, type ReciterId } from '@/domain/audio';
import { splitVerseWords } from '@/domain/quran';
import { loadQuranVerseText } from '@/features/listening';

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
    // 9 reciters × 6,236 verses, less the one verse quran-align left without segments (12:76,
    // Saud Al-Shuraim); QuranLab times every verse of its three.
    expect(timedVerses).toBe(9 * 6236 - 1);
  });

  it('gives null for a reciter without word timings', () => {
    expect(loadSurahTimings('nobody' as never, 1, 7)).toBeNull();
  });

  it('refuses a surah out of the Quran', () => {
    expect(() => loadSurahTimings('mishary-alafasy', 115, 1)).toThrow(RangeError);
  });
});

describe('rule 8 — QuranLab names one word more than the text at 15:7, 27:20 and 36:22', () => {
  const QURANLAB: readonly ReciterId[] = ['maher-al-muaiqly', 'saad-al-ghamdi', 'yasser-ad-dosari'];
  const VERSES = [
    { surah: 15, verse: 7 },
    { surah: 27, verse: 20 },
    { surah: 36, verse: 22 },
  ];

  it.each(QURANLAB)(
    '%s: no word lights there, the timings cannot serve (D144)',
    async (reciterId) => {
      for (const verse of VERSES) {
        const timings = loadSurahTimings(reciterId, verse.surah, verseCountOf(verse.surah));
        const runs = timings?.verses[verse.verse - 1] ?? [];
        const shown = splitVerseWords(await loadQuranVerseText(verse)).length;
        expect(runs[runs.length - 1]?.lastWord).toBe(shown + 1);
        for (const run of runs) {
          expect(
            followAt({
              item: { kind: 'verse', verse, recording: verse },
              timings,
              positionMs: run.startMs,
              displayedWordCount: shown,
            }),
          ).toEqual({ kind: 'verse', verse });
        }
      }
    },
  );

  it('elsewhere the same reciters light word by word', async () => {
    const verse = { surah: 1, verse: 2 };
    const timings = loadSurahTimings('maher-al-muaiqly', 1, 7);
    const [first] = timings?.verses[1] ?? [];
    const shown = splitVerseWords(await loadQuranVerseText(verse)).length;
    expect(
      followAt({
        item: { kind: 'verse', verse, recording: verse },
        timings,
        positionMs: first?.startMs ?? 0,
        displayedWordCount: shown,
      }),
    ).toMatchObject({ kind: 'words', firstWord: 1 });
  });
});
