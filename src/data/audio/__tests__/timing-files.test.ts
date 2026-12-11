import structureData from '../../../../assets/data/structure.json';
import { readyReciters, shownWordsOf, type ReciterId } from '@/domain/audio';
import { splitVerseWords } from '@/domain/quran';
import { loadQuranVerseText } from '@/features/listening';

import { TIMING_FILES } from '../timing-files.generated';
import { verseWordCuts } from '../timed-words';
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

describe('rule 8 — the nine voices name one word more at 15:7, 27:20 and 36:22 (D145)', () => {
  const VERSES = [
    { surah: 15, verse: 7 },
    { surah: 27, verse: 20 },
    { surah: 36, verse: 22 },
  ];

  /**
   * The timings count the words of the Tanzil Uthmani text, which writes « لَو ما », « ما لِىَ » and
   * « وَما لِىَ » as two words where the Uthmani of the app writes them as one. The extra segment is
   * that second half of a word — not a marker, not the basmala — and every voice has it, those of
   * quran-align as well as those of QuranLab. The light covers the one word shown (`shownWordsOf`).
   */
  const timedReciters = (): readonly ReciterId[] =>
    readyReciters()
      .filter(({ wordTimings }) => wordTimings !== null)
      .map(({ id }) => id);

  it.each(timedReciters())('%s names one word more than the Uthmani shown there', async (id) => {
    for (const verse of VERSES) {
      const timings = loadSurahTimings(id, verse.surah, verseCountOf(verse.surah));
      const runs = timings?.verses[verse.verse - 1] ?? [];
      const shown = splitVerseWords(await loadQuranVerseText(verse)).length;
      expect(runs[runs.length - 1]?.lastWord).toBe(shown + 1);
    }
  });

  it.each(timedReciters())('%s lights the one word shown for both of them', async (id) => {
    for (const verse of VERSES) {
      const timings = loadSurahTimings(id, verse.surah, verseCountOf(verse.surah));
      const runs = timings?.verses[verse.verse - 1] ?? [];
      const shown = splitVerseWords(await loadQuranVerseText(verse)).length;
      const cuts = verseWordCuts(verse, 'uthmani');
      const lit = runs.map((run) =>
        shownWordsOf(
          {
            shownWordCount: shown,
            timedTextWordCount: shown + cuts.timedBeyondUthmani,
            timedWordCount: runs[runs.length - 1]?.lastWord ?? 0,
            untimedAfterFirst: 0,
            difference: cuts.difference,
          },
          run.firstWord,
          run.lastWord,
        ),
      );
      // One word of the text shown per segment, and the two segments of the joined word give it.
      expect(lit).not.toContain(null);
      const joined = cuts.difference;
      if (joined === null || joined.kind !== 'joined') throw new Error('no joined word here');
      expect(lit[joined.word - 1]).toEqual({ first: joined.word, last: joined.word });
      expect(lit[joined.word]).toEqual({ first: joined.word, last: joined.word });
      expect(lit[lit.length - 1]).toEqual({ first: shown, last: shown });
    }
  });
});
