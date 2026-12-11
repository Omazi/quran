/**
 * D147: while the person recites into the microphone (D64), the light goes **word by word** on
 * every verse of the Quran, in both scripts — never on the whole verse. This test walks the whole
 * Quran: it is the proof, not a reasoning about it.
 *
 * The 61 verses where the simple spelling writes one word of the Uthmani text as two are the ones
 * that used to fall back on `{ kind: 'verse' }`; they are named here so the walk cannot pass by
 * leaving them out.
 */
import structureData from '../../../../assets/data/structure.json';
import imlaeiData from '../../../../assets/data/verses/imlaei.json';
import uthmaniData from '../../../../assets/data/verses/uthmani.json';
import { startFollowing, type FollowState } from '@/domain/listening';
import { splitVerseWords, type VerseRef } from '@/domain/quran';
import type { ReaderScript } from '@/store';

import { verseLook, type TrackWord, type WordLook } from '../follow-model';

const UTHMANI = uthmaniData as unknown as Record<string, readonly string[]>;
const IMLAEI = imlaeiData as unknown as Record<string, readonly string[]>;
const SCRIPTS: readonly ReaderScript[] = ['uthmani', 'imlaei'];

/** How many failures are named in the message; the rest are only counted. */
const FAILURES_NAMED = 30;

const verseCountOf = (surah: number): number => {
  const entry = structureData.surahs[surah - 1];
  if (entry === undefined) throw new RangeError(`No surah ${surah}`);
  return entry.verseCount;
};

function wordsOf(texts: Record<string, readonly string[]>, ref: VerseRef): readonly string[] {
  const text = texts[String(ref.surah)]?.[ref.verse - 1];
  if (text === undefined) throw new RangeError(`No text for ${ref.surah}:${ref.verse}`);
  return splitVerseWords(text);
}

/** The track of one verse alone: what `buildFollowTrack` holds for it, page left aside. */
function trackOf(ref: VerseRef): readonly TrackWord[] {
  return wordsOf(UTHMANI, ref).map((text, word) => ({ ...ref, word, page: 1, text }));
}

const state = (next: number, current: number | null, reread: number | null): FollowState => ({
  ...startFollowing(0),
  next,
  current,
  reread,
});

/** The run of words lit (`current`), from 1, or the reason the looks are not a single pool. */
function litWords(looks: readonly WordLook[]): { first: number; last: number } | string {
  const first = looks.indexOf('current');
  if (first === -1) return 'no word lit';
  const last = looks.lastIndexOf('current');
  for (let index = first; index <= last; index += 1) {
    if (looks[index] !== 'current') return 'two pools of light';
  }
  for (let index = 0; index < first; index += 1) {
    if (looks[index] !== 'read' && looks[index] !== 'reread') {
      return `word ${index + 1} before the light looks ${looks[index]}`;
    }
  }
  for (let index = last + 1; index < looks.length; index += 1) {
    if (looks[index] !== 'upcoming')
      return `word ${index + 1} after the light looks ${looks[index]}`;
  }
  return { first: first + 1, last: last + 1 };
}

describe('D147 — the light of the microphone, on the whole Quran', () => {
  it.each(SCRIPTS)('lights every verse word by word in the %s script', (script) => {
    const failures: string[] = [];
    let extra = 0;
    const fail = (message: string): void => {
      if (failures.length < FAILURES_NAMED) failures.push(message);
      else extra += 1;
    };
    const texts = script === 'uthmani' ? UTHMANI : IMLAEI;

    for (let surah = 1; surah <= structureData.surahs.length; surah += 1) {
      for (let verse = 1; verse <= verseCountOf(surah); verse += 1) {
        const ref = { surah, verse };
        const track = trackOf(ref);
        const shown = wordsOf(texts, ref).length;
        let before = 0;
        for (let word = 0; word < track.length; word += 1) {
          const look = verseLook(track, state(word + 1, word, null), ref, script, shown);
          const where = `${surah}:${verse} ${script} at word ${word + 1}`;
          if (look === null || look.kind !== 'words') {
            fail(`${where}: ${look === null ? 'no light' : 'the whole verse is lit'}`);
            break;
          }
          if (look.looks.length !== shown) {
            fail(`${where}: ${look.looks.length} words drawn for ${shown} shown`);
            break;
          }
          const lit = litWords(look.looks);
          if (typeof lit === 'string') {
            fail(`${where}: ${lit}`);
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

    expect({ failures, extra }).toEqual({ failures: [], extra: 0 });
  });

  it('counts 61 verses whose two scripts cut their words otherwise, and lights them all', () => {
    const differing: string[] = [];
    for (let surah = 1; surah <= structureData.surahs.length; surah += 1) {
      for (let verse = 1; verse <= verseCountOf(surah); verse += 1) {
        const ref = { surah, verse };
        const uthmani = wordsOf(UTHMANI, ref).length;
        const simple = wordsOf(IMLAEI, ref).length;
        if (uthmani === simple) continue;
        differing.push(`${surah}:${verse}`);
        const track = trackOf(ref);
        const look = verseLook(track, state(1, 0, null), ref, 'imlaei', simple);
        expect({
          at: `${surah}:${verse}`,
          kind: look?.kind,
          drawn: look?.kind === 'words' ? look.looks.length : null,
        }).toEqual({ at: `${surah}:${verse}`, kind: 'words', drawn: simple });
      }
    }
    expect(differing.length).toBe(61);
  });

  it('a word to read again is kept when the simple spelling writes that word as two (2:77)', () => {
    // 2:77 : the simple spelling writes the first Uthmani word as two words.
    const ref = { surah: 2, verse: 77 };
    const track = trackOf(ref);
    const simple = wordsOf(IMLAEI, ref).length;
    expect(simple).toBe(track.length + 1);
    const look = verseLook(track, state(2, 1, 0), ref, 'imlaei', simple);
    expect(look?.kind === 'words' && look.looks.slice(0, 3)).toEqual([
      'reread',
      'reread',
      'current',
    ]);
  });
});
