/**
 * Regression cases of the word-by-word following (D68), from real readings of the voice bench:
 * the passes Whisper wrote on whole recordings go through the engine's word giving
 * (`createTranscriptStabilizer`), then through the reader's following and the recital by heart,
 * batch by batch, as the screens receive them.
 */
import uthmani from '../../../../assets/data/verses/uthmani.json';
import { followRecitation, startFollowing, type FollowState } from '@/domain/listening';
import { hearRecital, startRecital } from '@/domain/memorize';

import { FOLLOW_RECORDINGS, type FollowRecording } from '../__fixtures__/follow-recordings';
import { createTranscriptStabilizer, whisperWords } from '../transcript';

const verses = uthmani as unknown as Record<string, string[]>;
const wordsOf = (surah: number, verse: number) => verses[String(surah)]![verse - 1]!.split(' ');

/** The engine's word giving in follow mode (D79: the last word of a reading waits for more). */
const followStabilizer = () => createTranscriptStabilizer({ lastWordWaitsForMore: true });

/** The batches of final words the engine gives for these passes, each with its phrase (from 0). */
function phraseBatchesOf(recording: FollowRecording): { phrase: number; words: string[] }[] {
  let stabilizer = followStabilizer();
  let phrase = 0;
  const batches: { phrase: number; words: string[] }[] = [];
  for (const pass of recording.passes) {
    const words = whisperWords(pass.text);
    const given = pass.close ? stabilizer.close(words) : stabilizer.update(words);
    if (given.length > 0) batches.push({ phrase, words: given });
    if (pass.close) {
      stabilizer = followStabilizer();
      phrase += 1;
    }
  }
  return batches;
}

/** The batches of final words the engine gives for these passes. */
function batchesOf(recording: FollowRecording): string[][] {
  return phraseBatchesOf(recording).map((batch) => batch.words);
}

interface Followed {
  /** Track indexes of the words recited right (first time each verse is said). */
  readonly recited: readonly number[];
  readonly lit: ReadonlySet<number>;
  /** Words shown red at the end of some batch. */
  readonly red: ReadonlySet<number>;
  readonly verseStart: (verse: number) => number;
}

function followReader(recording: FollowRecording): Followed {
  const { surah, verse: first } = recording.from;
  const count = verses[String(surah)]!.length;
  const starts = new Map<number, number>();
  const page: string[] = [];
  for (let verse = first; verse <= count; verse += 1) {
    starts.set(verse, page.length);
    page.push(...wordsOf(surah, verse));
  }
  const recited = new Set<number>();
  for (const [, verse] of recording.recited) {
    const start = starts.get(verse)!;
    wordsOf(surah, verse).forEach((_, i) => recited.add(start + i));
  }
  let state: FollowState = startFollowing(0);
  const lit = new Set<number>();
  const red = new Set<number>();
  for (const batch of batchesOf(recording)) {
    state = followRecitation(state, page, batch);
    for (let i = 0; i < state.next; i += 1) lit.add(i);
    if (state.reread !== null) red.add(state.reread);
  }
  return { recited: [...recited], lit, red, verseStart: (verse) => starts.get(verse)! };
}

function recording(name: string): FollowRecording {
  return FOLLOW_RECORDINGS.find((each) => each.name.startsWith(name))!;
}

describe('following real recitations of the voice bench (D68)', () => {
  it('as-Sudais, Al-Fatiha: every word followed, none red, though Whisper dropped the basmala', () => {
    const followed = followReader(recording('abdurrahmaansudais-001-001|orig'));
    expect(followed.recited.filter((i) => !followed.lit.has(i))).toEqual([]);
    expect([...followed.red]).toEqual([]);
  });

  it('as-Sudais, Al-Fatiha by heart: no word red', () => {
    const rec = recording('abdurrahmaansudais-001-001|orig');
    let state = startRecital(verses['1']!.flatMap((v) => v.split(' ')));
    for (const batch of batchesOf(rec)) state = hearRecital(state, batch);
    expect(state.everRed).toEqual([]);
    // The recording ends with 1:5, the 17th word.
    expect(state.next).toBe(17);
  });

  it('a basmala said before the first verse leaves the first word unmarked, and the reader is followed', () => {
    const followed = followReader(recording('faraj-2-1|orig'));
    expect(followed.red.has(0)).toBe(false);
    expect(followed.recited.filter((i) => followed.lit.has(i)).length).toBeGreaterThanOrEqual(10);
  });

  it('a verse taken again from its start: no red, every word followed', () => {
    const followed = followReader(recording('husary-112-001|reprise1'));
    expect([...followed.red]).toEqual([]);
    expect(followed.recited.filter((i) => !followed.lit.has(i))).toEqual([]);
  });

  it('a hesitation in the middle of a verse: no red, every word followed', () => {
    const followed = followReader(recording('husary-112-001|pause3s'));
    expect([...followed.red]).toEqual([]);
    expect(followed.recited.filter((i) => !followed.lit.has(i))).toEqual([]);
  });

  it('a verse left out: the first word left out is red, and every word after it is followed', () => {
    const followed = followReader(recording('abdurrahmaansudais-001-001|skipverse2'));
    expect([...followed.red]).toEqual([followed.verseStart(2)]);
    expect(followed.recited.filter((i) => !followed.lit.has(i))).toEqual([]);
  });

  it('tartil (D79): a held vowel read the same twice never lights the next verse before it is said', () => {
    // Abdulbasit, 114:1-4 slowed to tartil, one phrase per verse. Before D79, « النار » (the held
    // alif of « ٱلنَّاسِ ») was given, and the real « ٱلنَّاسِ » then lit 114:2 seven seconds early.
    const rec = recording('abdulbasitmurattal-114-001~tartil');
    const page = [1, 2, 3, 4, 5, 6].flatMap((verse) => wordsOf(114, verse));
    const verseEnds = [1, 2, 3, 4].map((verse) =>
      [1, 2, 3, 4].slice(0, verse).reduce((sum, v) => sum + wordsOf(114, v).length, 0),
    );
    let state: FollowState = startFollowing(0);
    for (const { phrase, words } of phraseBatchesOf(rec)) {
      state = followRecitation(state, page, words);
      expect(state.next).toBeLessThanOrEqual(verseEnds[phrase]!);
    }
    expect(state.next).toBe(verseEnds[3]);
    expect(state.reread).toBeNull();
  });
});
