/**
 * Rule 8 (D145): while a reciter is heard, the light goes word by word on **every** verse of the
 * Quran, for each of the nine voices and in both scripts. This test walks the whole Quran — it is
 * the proof that no verse is left without light, not a reasoning about it.
 *
 * The one verse left out is named below: quran-align gave Saud Al-Shuraim no segment at all there,
 * so nothing can be followed (checked by its own test).
 */
import structureData from '../../../../assets/data/structure.json';
import imlaeiData from '../../../../assets/data/verses/imlaei.json';
import uthmaniData from '../../../../assets/data/verses/uthmani.json';
import { loadSurahTimings, type SessionState } from '@/data/audio';
import { readyReciters, type ReciterId } from '@/domain/audio';
import { splitVerseWords, type VerseRef } from '@/domain/quran';
import type { ReaderScript } from '@/store';

import { listeningLight, listeningLook } from '../listening-light';

const UTHMANI = uthmaniData as unknown as Record<string, readonly string[]>;
const IMLAEI = imlaeiData as unknown as Record<string, readonly string[]>;
const SCRIPTS: readonly ReaderScript[] = ['uthmani', 'imlaei'];

/** The verse no reciter can be followed on: quran-align left it without a single segment. */
const WITHOUT_SEGMENTS = { reciterId: 'saud-ash-shuraim', surah: 12, verse: 76 } as const;

/** How many failures are named in the message; the rest are only counted. */
const FAILURES_NAMED = 30;

const timedReciters = (): readonly ReciterId[] =>
  readyReciters()
    .filter(({ wordTimings }) => wordTimings !== null)
    .map(({ id }) => id);

const verseCountOf = (surah: number): number => {
  const entry = structureData.surahs[surah - 1];
  if (entry === undefined) throw new RangeError(`No surah ${surah}`);
  return entry.verseCount;
};

const wordsOf = (text: string | undefined, ref: VerseRef): number => {
  if (text === undefined) throw new RangeError(`No text for ${ref.surah}:${ref.verse}`);
  return splitVerseWords(text).length;
};

const playingAt = (verse: VerseRef, positionMs: number): SessionState => ({
  phase: 'playing',
  item: { kind: 'verse', verse, recording: verse },
  index: 0,
  step: null,
  positionMs,
  durationMs: 0,
});

/** The words lit, from 1, or a reason why nothing is lit. */
function litWords(looks: readonly string[]): { first: number; last: number } | string {
  const first = looks.indexOf('current');
  if (first === -1) return 'no word lit';
  const last = looks.lastIndexOf('current');
  for (let index = first; index <= last; index += 1) {
    if (looks[index] !== 'current') return 'the words lit are not side by side';
  }
  for (const [index, look] of looks.entries()) {
    if (look !== 'current' && look !== 'plain') return `a word looks ${look}`;
    if (look === 'current' && (index < first || index > last)) return 'two pools of light';
  }
  return { first: first + 1, last: last + 1 };
}

describe('rule 8 — the light of a reciter, on the whole Quran', () => {
  it.each(timedReciters())('%s lights every verse, word by word, in both scripts', (reciterId) => {
    const failures: string[] = [];
    let extra = 0;
    const fail = (message: string): void => {
      if (failures.length < FAILURES_NAMED) failures.push(message);
      else extra += 1;
    };

    for (let surah = 1; surah <= structureData.surahs.length; surah += 1) {
      const timings = loadSurahTimings(reciterId, surah, verseCountOf(surah));
      for (let verse = 1; verse <= verseCountOf(surah); verse += 1) {
        const ref = { surah, verse };
        if (reciterId === WITHOUT_SEGMENTS.reciterId && surah === 12 && verse === 76) continue;
        const runs = timings?.verses[verse - 1] ?? [];
        const uthmaniWords = wordsOf(UTHMANI[String(surah)]?.[verse - 1], ref);
        const positions = [0, ...runs.map(({ startMs }) => startMs)];
        for (const script of SCRIPTS) {
          const shown =
            script === 'uthmani' ? uthmaniWords : wordsOf(IMLAEI[String(surah)]?.[verse - 1], ref);
          let before = 0;
          for (const positionMs of positions) {
            const light = listeningLight(playingAt(ref, positionMs), timings);
            const look = listeningLook(light, ref, shown, uthmaniWords, script);
            const where = `${reciterId} ${surah}:${verse} ${script} at ${positionMs} ms`;
            if (look === null || look.kind !== 'words') {
              fail(`${where}: no light`);
              break;
            }
            const lit = litWords(look.looks);
            if (typeof lit === 'string') {
              fail(`${where}: ${lit}`);
              break;
            }
            if (look.looks.length !== shown) {
              fail(`${where}: ${look.looks.length} words drawn for ${shown} shown`);
              break;
            }
            if (lit.first < before) {
              fail(`${where}: the light went back to word ${lit.first} after ${before}`);
              break;
            }
            before = lit.first;
          }
        }
      }
    }

    expect({ failures, extra }).toEqual({ failures: [], extra: 0 });
  });

  it('the one verse without a single segment is Saud Al-Shuraim’s 12:76, and no other', () => {
    const empty: string[] = [];
    for (const reciterId of timedReciters()) {
      for (let surah = 1; surah <= structureData.surahs.length; surah += 1) {
        const timings = loadSurahTimings(reciterId, surah, verseCountOf(surah));
        timings?.verses.forEach((runs, index) => {
          if (runs.length === 0) empty.push(`${reciterId} ${surah}:${index + 1}`);
        });
      }
    }
    expect(empty).toEqual([
      `${WITHOUT_SEGMENTS.reciterId} ${WITHOUT_SEGMENTS.surah}:${WITHOUT_SEGMENTS.verse}`,
    ]);
  });
});
