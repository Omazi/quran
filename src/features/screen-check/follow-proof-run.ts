/**
 * CHECK BUILD ONLY (loaded through `door.ts`). The follow proof of the iOS check (D70): the voice
 * proof's recordings played to the app's real speech engine in follow mode, in the simulator, and
 * everything it tells fed to the screens' own rules as their hooks feed them: the reader
 * (`followRecitation`, `previewRecitation`, as `use-recitation-follow.ts`) and Le prof
 * (`hearRecital`, `previewRecital`, `noteSilence` with `recitalSilence`, as `use-recital.ts`).
 * Every word of a clip is read correctly, so a red word is a false red. Written down per clip:
 * words followed, false reds, and how long after the end of each word it was lit (from the word
 * times measured on the bench, `FOLLOW_PROOF_WORD_ENDS`). Pure: the engine and the clock are given.
 */
import {
  followRecitation,
  previewRecitation,
  startFollowing,
  type FollowState,
  type SpeechEngine,
} from '@/domain/listening';
import {
  hearRecital,
  noteSilence,
  previewRecital,
  recitalSilence,
  startRecital,
  type RecitalState,
} from '@/domain/memorize';
import { splitVerseWords, type VerseRef } from '@/domain/quran';
import { READER_CONFIG } from '@/features/reader/config';
import { buildFollowTrack } from '@/features/reader/follow-model';

import type { ProofClip } from './voice-proof-run';

/**
 * When each word of a clip ends, in seconds from the start of the recording: whisper.cpp's DTW
 * alignment of the recording, mapped onto the words of 83:1-3 (the follow bench, D70; Faraj
 * Elahjal's dataset, permissive licence). Keyed by the clip's id (its name before `__`).
 */
export const FOLLOW_PROOF_WORD_ENDS: Readonly<Record<string, readonly number[]>> = {
  'faraj-2': [5.24, 7.54, 8.26, 8.56, 9.4, 10.44, 11.02, 12.84, 13.58, 14.59, 14.92, 15.92, 17.8],
  'faraj-27': [0.82, 2.0, 3.02, 4.74, 5.06, 6.18, 6.54, 7.82, 8.09, 8.5, 9.22, 10.16, 11.1],
  'faraj-39': [0.39, 2.7, 3.29, 3.64, 4.92, 6.04, 6.36, 7.98, 8.82, 9.71, 10.0, 10.89, 11.78],
  'faraj-51': [1.44, 3.64, 4.5, 5.0, 5.76, 6.6, 7.28, 9.2, 9.94, 11.06, 11.36, 12.58, 13.34],
  // faraj-15: barely understood by the model (13 words, 3 found by the alignment): no times.
};

export interface FollowProofResult {
  readonly clip: ProofClip;
  readonly words: number;
  readonly readerFollowed: number;
  readonly readerFalseReds: readonly string[];
  readonly profFollowed: number;
  readonly profFalseReds: readonly string[];
  /** Hints shown while a voice was heard (none should be). */
  readonly profHintsWhileVoice: number;
  /** For each word lit and timed: seconds from its end to the moment it was shown lit. */
  readonly lagsS: readonly number[];
  readonly readingsMs: readonly number[];
  readonly ending: string;
}

export interface FollowProofDependencies {
  readonly clips: readonly ProofClip[];
  /** The engine in follow mode on one clip; it calls `onReading` after each reading. */
  readonly createEngine: (clip: ProofClip, onReading: (ms: number) => void) => SpeechEngine | null;
  /** The Uthmani text, as the reader is given it. */
  readonly uthmaniTextOf: (ref: VerseRef) => string;
  /** The number of verses of a surah, for Le prof's page. */
  readonly verseCount: (surah: number) => number;
  readonly isQuranWord: (word: string) => boolean;
  readonly now: () => number;
  readonly log: (line: string) => void;
  readonly clipTimeoutMs?: number;
  /** How often Le prof measures the silence, as `use-recital.ts` (250 ms). */
  readonly tickMs?: number;
  readonly wordEnds?: Readonly<Record<string, readonly number[]>>;
  /**
   * The follow listens until stopped (a minute of silence ends it): the proof finishes it, as the
   * reader's stop button does (D72), after this long without a word or a voice, once the
   * recording has played.
   */
  readonly quietEndMs?: number;
}

function quantile(values: readonly number[], q: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1))]!;
}

const seconds = (value: number | null) => (value === null ? '-' : `${value.toFixed(1)} s`);

export function describeFollowResult(result: FollowProofResult): string {
  const { lagsS } = result;
  const median = quantile(lagsS, 0.5);
  const readings = result.readingsMs;
  const readingMedian = quantile(readings, 0.5);
  return (
    `voice-proof: follow ${result.clip.name} | reader followed ${result.readerFollowed}/${result.words}, ` +
    `false red ${result.readerFalseReds.length}${result.readerFalseReds.length > 0 ? ` (${result.readerFalseReds.join(' ')})` : ''}, ` +
    `lag median ${seconds(median)} p90 ${seconds(quantile(lagsS, 0.9))} (${lagsS.length} words timed) | ` +
    `Le prof followed ${result.profFollowed}/${result.words}, false red ${result.profFalseReds.length}` +
    `${result.profFalseReds.length > 0 ? ` (${result.profFalseReds.join(' ')})` : ''}, ` +
    `hints while the voice was heard ${result.profHintsWhileVoice} | ` +
    `${readings.length} readings, median ${readingMedian === null ? '-' : Math.round(readingMedian)} ms | ${result.ending}`
  );
}

const REVEALED = new Set(['recited', 'helped', 'corrected', 'unheard']);

async function followClip(
  clip: ProofClip,
  deps: FollowProofDependencies,
): Promise<FollowProofResult> {
  const readingsMs: number[] = [];
  const start = { surah: clip.surah, verse: clip.firstVerse };
  const track = buildFollowTrack(start, deps.uthmaniTextOf, READER_CONFIG.follow.pagesAhead);
  const page = track.map((word) => word.text);
  let words = 0;
  for (let verse = clip.firstVerse; verse <= clip.lastVerse; verse += 1) {
    words += splitVerseWords(deps.uthmaniTextOf({ surah: clip.surah, verse })).length;
  }
  const recitalWords: string[] = [];
  for (let verse = clip.firstVerse; verse <= deps.verseCount(clip.surah); verse += 1) {
    recitalWords.push(...splitVerseWords(deps.uthmaniTextOf({ surah: clip.surah, verse })));
  }
  const options = { isQuranWord: deps.isQuranWord };
  const engine = deps.createEngine(clip, (ms) => readingsMs.push(ms));
  const empty = (ending: string): FollowProofResult => ({
    clip,
    words,
    readerFollowed: 0,
    readerFalseReds: [],
    profFollowed: 0,
    profFalseReds: [],
    profHintsWhileVoice: 0,
    lagsS: [],
    readingsMs,
    ending,
  });
  if (engine === null) return empty('no engine');

  let reader: FollowState = startFollowing(0);
  let readerPartial: readonly string[] = [];
  const readerRed = new Set<number>();
  const shownLitAt = new Map<number, number>();
  let prof: RecitalState = startRecital(recitalWords);
  let silence = recitalSilence(deps.now());
  let voice = false;
  let hintsWhileVoice = 0;
  let startedAt = deps.now();
  let lastNewsAt = deps.now();

  const draw = () => {
    const shown =
      readerPartial.length > 0 ? previewRecitation(reader, page, readerPartial, options) : reader;
    const at = (deps.now() - startedAt) / 1000;
    for (let i = 0; i < shown.next; i += 1) if (!shownLitAt.has(i)) shownLitAt.set(i, at);
    if (shown.reread !== null) readerRed.add(shown.reread);
  };
  let isFinishing = false;
  const tick = () => {
    if (!isFinishing && !voice && deps.now() - lastNewsAt >= (deps.quietEndMs ?? 6000)) {
      // As the reader's stop button (D72): the engine reads what it heard, then ends.
      isFinishing = true;
      if (engine.finish !== undefined) engine.finish();
      else void engine.stop().then(() => stopQuiet?.());
    }
    const before = prof.hint;
    prof = noteSilence(prof, silence.silentMs(deps.now()));
    if (prof.hint > before && voice) hintsWhileVoice += 1;
  };

  let stopQuiet: (() => void) | null = null;
  const ending = await new Promise<string>((resolve) => {
    let ticker: ReturnType<typeof setInterval> | null = null;
    stopQuiet = () => done('stopped after the recitation');
    const timer = setTimeout(() => done('timeout'), deps.clipTimeoutMs ?? 90_000);
    let finished = false;
    function done(why: string) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      if (ticker !== null) clearInterval(ticker);
      resolve(why);
    }
    engine.onWords((heard) => {
      lastNewsAt = deps.now();
      reader = followRecitation(reader, page, heard, options);
      silence = silence.heard(deps.now());
      prof = hearRecital(prof, heard, options);
      draw();
    });
    engine.onActivity?.((activity) => {
      readerPartial = activity.partial;
      voice = activity.voice;
      lastNewsAt = deps.now();
      silence = silence.voice(activity.voice, deps.now());
      // Le prof's preview draws words, never a red: nothing to count here.
      previewRecital(prof, activity.partial, options);
      draw();
    });
    engine.onEnd((reason, failure) =>
      done(failure === undefined ? reason : `${reason}: ${failure}`),
    );
    engine.start().then(
      () => {
        startedAt = deps.now();
        lastNewsAt = startedAt;
        silence = recitalSilence(startedAt);
        ticker = setInterval(tick, deps.tickMs ?? 250);
      },
      (error: unknown) =>
        done(`failed to start: ${error instanceof Error ? error.message : String(error)}`),
    );
  });
  await engine.stop().catch(() => undefined);

  const clipWords = Array.from({ length: words }, (_, i) => i);
  const ends = (deps.wordEnds ?? FOLLOW_PROOF_WORD_ENDS)[clip.name.split('__')[0]!];
  const lagsS =
    ends === undefined || ends.length !== words
      ? []
      : clipWords.filter((i) => shownLitAt.has(i)).map((i) => shownLitAt.get(i)! - ends[i]!);
  return {
    clip,
    words,
    readerFollowed: clipWords.filter((i) => i < reader.next).length,
    readerFalseReds: clipWords.filter((i) => readerRed.has(i)).map((i) => page[i]!),
    profFollowed: clipWords.filter((i) => REVEALED.has(prof.marks[i]!)).length,
    profFalseReds: clipWords.filter((i) => prof.everRed.includes(i)).map((i) => recitalWords[i]!),
    profHintsWhileVoice: hintsWhileVoice,
    lagsS,
    readingsMs,
    ending,
  };
}

/** Every clip, one after the other; the last line sums them up. */
export async function runFollowProof(deps: FollowProofDependencies): Promise<FollowProofResult[]> {
  deps.log(`voice-proof: follow start, ${deps.clips.length} clips`);
  const results: FollowProofResult[] = [];
  for (const clip of deps.clips) {
    const result = await followClip(clip, deps);
    results.push(result);
    deps.log(describeFollowResult(result));
  }
  const sum = (pick: (r: FollowProofResult) => number) => results.reduce((s, r) => s + pick(r), 0);
  const lags = results.flatMap((r) => r.lagsS);
  deps.log(
    `voice-proof: follow DONE reader followed ${sum((r) => r.readerFollowed)}/${sum((r) => r.words)}, ` +
      `false red ${sum((r) => r.readerFalseReds.length)}, lag median ${seconds(quantile(lags, 0.5))} ` +
      `p90 ${seconds(quantile(lags, 0.9))} | Le prof followed ${sum((r) => r.profFollowed)}/${sum((r) => r.words)}, ` +
      `false red ${sum((r) => r.profFalseReds.length)}, hints while the voice was heard ${sum((r) => r.profHintsWhileVoice)}`,
  );
  return results;
}
