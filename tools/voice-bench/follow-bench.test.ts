/**
 * The follow bench (docs/DECISIONS.md, D70): whole recordings through the app's real speech engine
 * in follow mode, on the simulated iPhone clock of bench-support (each reading takes
 * `fixedMs + perWordMs × words`), then everything the engine told, in order, replayed through the
 * screens' own rules, as their hooks call them:
 * - the reader (`use-recitation-follow.ts`): `followRecitation` on each batch of final words,
 *   `previewRecitation` on the words not final yet, the track lengthened as it goes;
 * - Le prof (`use-recital.ts`): `hearRecital` on final words, `previewRecital` on the others,
 *   `noteSilence` every 250 ms with the silence the screen measures (`recitalSilence`).
 * What the screens show is compared with what was recited, word by word, at reference times
 * (whisper.cpp's DTW alignment of each verse; `refs.json`, made outside the repo).
 *
 * Skipped unless FOLLOW_BENCH_JOBS is set. Nothing here ships in the app, and no audio enters the
 * repo: the jobs point at WAV files outside it.
 *
 *   FOLLOW_BENCH_JOBS=<jobs.jsonl> FOLLOW_BENCH_WORK=<dir> FOLLOW_BENCH_PHASE=listen,score \
 *     npx jest tools/voice-bench/follow-bench --runInBand
 *
 * jobs.jsonl: one {"id","stream","wav","cond","category","tempo","edit"} per line (see README).
 * <work> holds the driver (`whisper-driver`), the model, the readings' cache, `refs.json`; the
 * phase `listen` writes `listen-follow<tag>.jsonl` (resumable; FOLLOW_BENCH_SHARD=i/n runs one
 * share of the jobs), `score` writes `score-follow<tag>.json` and prints the tables.
 */
import * as quranData from '@/data/quran';
import { quranStructure } from '@/data/quran';
import { createWhisperSpeechEngine } from '@/data/speech/whisper-speech-engine';
import {
  followRecitation,
  previewRecitation,
  startFollowing,
  type FollowState,
} from '@/domain/listening';
import {
  hearRecital,
  judgeSpokenContinuation,
  noteSilence,
  previewRecital,
  recitalSilence,
  startRecital,
  type RecitalState,
} from '@/domain/memorize';
import { splitVerseWords, type VerseRef } from '@/domain/quran';
import { isSameWordHeard, normalizeArabic } from '@/domain/recognition';
import { loadUthmaniCorpus } from '@/domain/recognition/test-support/corpus';
import { READER_CONFIG } from '@/features/reader/config';
import { buildFollowTrack, nextVerse } from '@/features/reader/follow-model';

import {
  APP_DECODING,
  createWhisperDriver,
  fs,
  readWav,
  simulateListening,
  type SimulatedEvent,
  type SimulatedPass,
} from './bench-support';

const env = process.env;
const describeIf = env.FOLLOW_BENCH_JOBS === undefined ? describe.skip : describe;
const work = env.FOLLOW_BENCH_WORK ?? '/tmp/follow-bench';
const tag = env.FOLLOW_BENCH_TAG ?? '';
const phases = new Set((env.FOLLOW_BENCH_PHASE ?? 'listen,score').split(','));
/**
 * The options the screens give the rules (D70: the words of the Quran). Absent on a tree without
 * them (main before D70), where the rules take no options.
 */
const RULE_OPTIONS = {
  isQuranWord: (quranData as { isQuranWord?: (word: string) => boolean }).isQuranWord,
};

// ---- Inputs -----------------------------------------------------------------------------------

interface VerseTiming {
  surah: number;
  verse: number;
  start: number | null;
  end: number | null;
}
interface Stream {
  id: string;
  professional: boolean;
  seconds: number;
  verses: VerseTiming[];
}
type EditKind =
  'orig' | 'skipverse' | 'reprise' | 'skipword' | 'swapword' | 'pause' | 'sim-skip' | 'sim-swap';
interface Edit {
  kind: EditKind;
  verse?: number;
  shift?: number;
  word?: number;
  cutFrom?: number;
  cutTo?: number;
  insertedSeconds?: number;
}
interface Job {
  id: string;
  stream: string;
  wav: string;
  cond: string;
  category: string;
  tempo: number;
  edit: Edit;
}
interface Listened {
  id: string;
  latency: { fixedMs: number; perWordMs: number };
  events: SimulatedEvent[];
  passes: SimulatedPass[];
  endedAt: number;
}

function readLines<T>(file: string): T[] {
  if (!fs.existsSync(file)) return [];
  return fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as T);
}

function jobsOf(): Job[] {
  const filter = env.FOLLOW_BENCH_FILTER === undefined ? null : new RegExp(env.FOLLOW_BENCH_FILTER);
  return env
    .FOLLOW_BENCH_JOBS!.split(',')
    .flatMap((file: string) => readLines<Job>(file))
    .filter((job: Job) => filter === null || filter.test(job.id));
}

/** The room's own quiet after the reciter stops: noise at the level of the recording's quietest tenth. */
function quietOf(audio: Int16Array, chunkSamples: number): () => Int16Array {
  const levels: number[] = [];
  for (let i = 0; i + chunkSamples <= audio.length; i += chunkSamples) {
    let sum = 0;
    for (let j = i; j < i + chunkSamples; j += 1) sum += audio[j]! * audio[j]!;
    levels.push(Math.sqrt(sum / chunkSamples));
  }
  levels.sort((a, b) => a - b);
  const rms = Math.max(
    2,
    Math.min(levels[Math.floor(levels.length * 0.1)] ?? 2, 32768 * 10 ** (-52 / 20)),
  );
  let seed = 12345;
  return () => {
    const chunk = new Int16Array(chunkSamples);
    for (let i = 0; i < chunkSamples; i += 1) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      chunk[i] = Math.round(((seed / 0x7fffffff) * 2 - 1) * rms * Math.sqrt(3));
    }
    return chunk;
  };
}

// ---- Listening --------------------------------------------------------------------------------

/** One reading on the simulated iPhone (D70: an estimate, not a measure). */
const IPHONE_LATENCY = { fixedMs: 350, perWordMs: 20 };
/**
 * `FOLLOW_BENCH_SPEED=slow` (D72): every reading takes 3 s, as on the iOS check's simulator
 * (3.1 to 3.4 s per reading, 3.2 s for 5 s of silence), whatever its words.
 */
const SLOW_LATENCY = { fixedMs: 3000, perWordMs: 0 };

/** The latency of the readings: the named speed, else FOLLOW_BENCH_FIXED_MS / _PER_WORD_MS. */
function latencyOf(vars: NodeJS.ProcessEnv): { fixedMs: number; perWordMs: number } {
  const base = vars.FOLLOW_BENCH_SPEED === 'slow' ? SLOW_LATENCY : IPHONE_LATENCY;
  return {
    fixedMs: Number(vars.FOLLOW_BENCH_FIXED_MS ?? base.fixedMs),
    perWordMs: Number(vars.FOLLOW_BENCH_PER_WORD_MS ?? base.perWordMs),
  };
}

async function listenAll(): Promise<void> {
  const jobs = jobsOf();
  const [shard, shards] = (env.FOLLOW_BENCH_SHARD ?? '0/1').split('/').map(Number) as [
    number,
    number,
  ];
  const out = `${work}/listen-follow${tag}.jsonl`;
  const done = new Set<string>();
  for (const file of fs.readdirSync(work)) {
    if (file.startsWith(`listen-follow${tag}.`) || file === `listen-follow${tag}.jsonl`) {
      for (const row of readLines<{ id: string }>(`${work}/${file}`)) done.add(row.id);
    }
  }
  const target = shards > 1 ? `${work}/listen-follow${tag}.${shard}.jsonl` : out;
  const driver = createWhisperDriver(
    env.FOLLOW_BENCH_DRIVER ?? `${work}/whisper-driver`,
    env.FOLLOW_BENCH_MODEL ?? `${work}/ggml-quran-base-q5_1.bin`,
    env.FOLLOW_BENCH_CACHE ?? `${work}/cache-follow.jsonl`,
  );
  const decoding = { ...APP_DECODING, threads: Number(env.FOLLOW_BENCH_THREADS ?? 1) };
  const latency = latencyOf(env);
  try {
    let index = -1;
    for (const job of jobs) {
      if (job.edit.kind.startsWith('sim-')) continue;
      index += 1;
      if (index % shards !== shard || done.has(job.id)) continue;
      const audio = readWav(job.wav);
      const listened = await simulateListening({
        createEngine: (capture, transcriber, timers) =>
          createWhisperSpeechEngine({
            capture,
            transcriber,
            mode: 'follow',
            timers,
            // As the reader's engine (speech-engine-door.ts, D79); FOLLOW_BENCH_HOLD_LAST=0: as before.
            lastWordWaitsForMore: env.FOLLOW_BENCH_HOLD_LAST !== '0',
          }),
        audio,
        quiet: quietOf(audio, 1600),
        chunkMs: 100,
        sampleRate: 16000,
        read: (samples) => driver.transcribe(samples, decoding),
        latency,
        maxMs: (audio.length / 16000) * 1000 + 6000,
        // The reader's stop reads what was heard (D72); FOLLOW_BENCH_END=stop: as before D72.
        finishAtEnd: env.FOLLOW_BENCH_END !== 'stop',
      });
      fs.appendFileSync(
        target,
        `${JSON.stringify({
          id: job.id,
          latency,
          events: listened.events,
          passes: listened.passes,
          endedAt: listened.endedAt,
        })}\n`,
      );
    }
  } finally {
    driver.close();
  }
}

// ---- What was recited -------------------------------------------------------------------------

/** One recited word: its place in the track, when it was said (s), and whether it was said right. */
interface Recited {
  idx: number;
  t0: number | null;
  t1: number | null;
  ok: boolean;
}

type Refs = Record<string, Record<string, [number, number][]>>;

const quantile = (values: readonly number[], q: number): number | null => {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1))]!;
};

interface TrackPlan {
  start: VerseRef;
  /** Track index of the first word of each verse of the stream. */
  firstOf: Map<number, number>;
  recited: Recited[];
  /** Words left out or said wrong on purpose (track indices). */
  errors: number[];
  /** Position in `recited` from which a recovery is counted (after an edit), or -1. */
  resumeAt: number;
}

function planOf(
  job: Job,
  stream: Stream,
  refs: Refs,
  textOf: (ref: VerseRef) => string,
): TrackPlan {
  const start = { surah: stream.verses[0]!.surah, verse: stream.verses[0]!.verse };
  const firstOf = new Map<number, number>();
  let at = 0;
  for (const v of stream.verses) {
    firstOf.set(v.surah * 1000 + v.verse, at);
    at += splitVerseWords(textOf(v)).length;
  }
  const timesOf = (v: VerseTiming): { t0: number | null; t1: number | null }[] => {
    const count = splitVerseWords(textOf(v)).length;
    const measured = refs[job.stream]?.[`${v.surah}:${v.verse}`];
    // Times of a recording whose words the alignment mostly failed to find are guesses: not used.
    const matched = (refs.__matched as unknown as Record<string, number> | undefined)?.[job.stream];
    if (matched !== undefined && matched < 0.6) {
      return new Array(count).fill(null).map(() => ({ t0: null, t1: null }));
    }
    if (measured !== undefined && measured.length === count) {
      return measured.map(([t0, t1]) => ({ t0, t1 }));
    }
    return new Array(count).fill(null).map(() => ({ t0: null, t1: null }));
  };
  const recited: Recited[] = [];
  const errors: number[] = [];
  let resumeAt = -1;
  const scale = (t: number | null, shift: number) =>
    t === null ? null : (t + shift) / (job.tempo || 1);
  const e = job.edit;
  for (const v of stream.verses) {
    const first = firstOf.get(v.surah * 1000 + v.verse)!;
    const times = timesOf(v);
    const target = e.verse !== undefined && v.verse === e.verse;
    if (e.kind === 'skipverse' && target) {
      times.forEach((_, i) => errors.push(first + i));
      resumeAt = recited.length;
      continue;
    }
    times.forEach((t, i) => {
      let shift = 0;
      if (e.kind === 'skipverse') {
        const skipped = stream.verses.find((x) => x.verse === e.verse)!;
        if (v.verse > e.verse!) shift = -((skipped.end ?? 0) - (skipped.start ?? 0));
      }
      if (e.kind === 'skipword' || e.kind === 'swapword' || e.kind === 'pause') {
        const cut = (e.cutTo ?? 0) - (e.cutFrom ?? 0);
        const delta = e.kind === 'pause' ? (e.insertedSeconds ?? 0) : -cut;
        if (t.t0 !== null && t.t0 >= (e.cutFrom ?? 0) - 0.01) shift = delta;
      }
      const item = { idx: first + i, t0: scale(t.t0, shift), t1: scale(t.t1, shift), ok: true };
      if (target && i === e.word && (e.kind === 'skipword' || e.kind === 'sim-skip')) {
        errors.push(first + i);
        resumeAt = recited.length;
        return;
      }
      if (target && i === e.word && (e.kind === 'swapword' || e.kind === 'sim-swap')) {
        errors.push(first + i);
        resumeAt = recited.length;
        recited.push({ ...item, ok: false });
        return;
      }
      if (target && i === e.word && e.kind === 'pause') resumeAt = recited.length;
      recited.push(item);
    });
  }
  if (e.kind === 'reprise') {
    // Verse 1, then the whole recording again from its start.
    const v = stream.verses[0]!;
    const first = firstOf.get(v.surah * 1000 + v.verse)!;
    const again = recited.map((r) => ({
      ...r,
      t0: r.t0 === null ? null : r.t0 + e.shift!,
      t1: r.t1 === null ? null : r.t1 + e.shift!,
    }));
    const head = timesOf(v).map((t, i) => ({ idx: first + i, t0: t.t0, t1: t.t1, ok: true }));
    resumeAt = head.length;
    return { start, firstOf, recited: [...head, ...again], errors, resumeAt };
  }
  return { start, firstOf, recited, errors, resumeAt };
}

/** A transcription-level mistake: one word the engine gave removed, or replaced by another. */
function simulate(
  listened: Listened,
  expected: string,
  before: number,
  kind: EditKind,
  id: string,
): Listened | null {
  let done = false;
  // The same word said earlier in the recording (« ٱلنَّاسِ » in 114:1 and 114:2) is left as it is.
  let skip = before;
  const events: SimulatedEvent[] = [];
  for (const event of listened.events) {
    if (event.kind !== 'words') {
      // The words not final yet would show the word: left out, as on a reading that never had it.
      events.push({ ...event, partial: [] });
      continue;
    }
    const words: string[] = [];
    for (const word of event.words) {
      if (!done && isSameWordHeard(word, expected) && skip-- <= 0) {
        done = true;
        if (kind === 'sim-swap') words.push('فَسَبِّحْ');
        continue;
      }
      words.push(word);
    }
    events.push({ ...event, words });
  }
  return done ? { ...listened, id, events } : null;
}

/** Events that happen at the same moment are drawn once (React batches them). */
function moments(events: readonly SimulatedEvent[]): SimulatedEvent[][] {
  const out: SimulatedEvent[][] = [];
  for (const event of events) {
    const last = out.at(-1);
    if (last !== undefined && last[0]!.at === event.at) last.push(event);
    else out.push([event]);
  }
  return out;
}

// ---- The reader, as use-recitation-follow.ts ---------------------------------------------------

interface ReaderRun {
  /** When each word was first shown lit (ms), confirmed or not. */
  shownLit: Map<number, number>;
  /** When each word was first lit by final words (ms). */
  lit: Map<number, number>;
  /** When each word was first shown red, and for how long (ms). */
  red: Map<number, { at: number; ms: number }>;
  track: readonly string[];
  final: FollowState;
  /** Times the words shown lit went back (a reading not confirmed yet, then one that reaches less). */
  backSteps: number;
  /** Words unlit by those steps back, in all. */
  backWords: number;
}

function runReader(
  listened: Listened,
  start: VerseRef,
  textOf: (ref: VerseRef) => string,
): ReaderRun {
  let track = buildFollowTrack(start, textOf, READER_CONFIG.follow.pagesAhead);
  let state: FollowState = startFollowing(0);
  let partial: readonly string[] = [];
  const shownLit = new Map<number, number>();
  const lit = new Map<number, number>();
  const red = new Map<number, { at: number; ms: number }>();
  let redNow: { index: number; at: number } | null = null;
  let shownNext = 0;
  let backSteps = 0;
  let backWords = 0;
  for (const moment of moments(listened.events)) {
    const at = moment[0]!.at;
    for (const event of moment) {
      if (event.kind === 'words') {
        const last = track.at(-1);
        const after = last === undefined ? null : nextVerse(last);
        if (after !== null && state.next >= track.length - READER_CONFIG.follow.extendWithinWords) {
          track = [...track, ...buildFollowTrack(after, textOf, READER_CONFIG.follow.pagesAhead)];
        }
        state = followRecitation(
          state,
          track.map((w) => w.text),
          event.words,
          RULE_OPTIONS,
        );
      } else {
        partial = event.partial;
      }
    }
    const page = track.map((w) => w.text);
    const shown =
      partial.length > 0 ? previewRecitation(state, page, partial, RULE_OPTIONS) : state;
    for (let i = 0; i < state.next; i += 1) if (!lit.has(i)) lit.set(i, at);
    for (let i = 0; i < shown.next; i += 1) if (!shownLit.has(i)) shownLit.set(i, at);
    if (shown.next < shownNext) {
      backSteps += 1;
      backWords += shownNext - shown.next;
    }
    shownNext = shown.next;
    const reread = shown.reread;
    if (redNow !== null && redNow.index !== reread) {
      red.get(redNow.index)!.ms += at - redNow.at;
      redNow = null;
    }
    if (reread !== null && redNow === null) {
      if (!red.has(reread)) red.set(reread, { at, ms: 0 });
      redNow = { index: reread, at };
    }
  }
  if (redNow !== null) red.get(redNow.index)!.ms += listened.endedAt - redNow.at;
  return {
    shownLit,
    lit,
    red,
    track: track.map((w) => w.text),
    final: state,
    backSteps,
    backWords,
  };
}

// ---- Le prof, as use-recital.ts -----------------------------------------------------------------

const TICK_MS = 250;

/**
 * The silence Le prof's hints count. On a tree without `recitalSilence` (main before D70), the
 * screen's own rule then: the clock restarts at each word heard and each time a voice starts.
 */
interface Silence {
  heard(at: number): Silence;
  voice(on: boolean, at: number): Silence;
  silentMs(now: number): number;
}
function legacySilence(last = 0): Silence {
  return {
    heard: (at) => legacySilence(at),
    voice: (on, at) => (on ? legacySilence(at) : legacySilence(last)),
    silentMs: (now) => now - last,
  };
}
const silenceStart = (): Silence =>
  typeof recitalSilence === 'function' ? (recitalSilence() as Silence) : legacySilence();
const previewProf = (state: RecitalState, partial: readonly string[]): RecitalState =>
  typeof previewRecital === 'function' ? previewRecital(state, partial, RULE_OPTIONS) : state;

interface ProfRun {
  final: RecitalState;
  revealedAt: Map<number, number>;
  shownAt: Map<number, number>;
  redAt: Map<number, number>;
  /** Hints raised while the reciter was saying a word (reference times), with the word awaited. */
  hintsWhileReciting: { at: number; next: number }[];
  hints: { at: number; next: number; level: number }[];
}

function runProf(
  listened: Listened,
  words: readonly string[],
  speaking: (seconds: number) => boolean,
): ProfRun {
  let state: RecitalState = startRecital(words);
  let partial: readonly string[] = [];
  let silence = silenceStart();
  const revealedAt = new Map<number, number>();
  const shownAt = new Map<number, number>();
  const redAt = new Map<number, number>();
  const hints: { at: number; next: number; level: number }[] = [];
  const hintsWhileReciting: { at: number; next: number }[] = [];
  const groups = moments(listened.events);
  let g = 0;
  const note = (at: number) => {
    for (let i = 0; i < state.words.length; i += 1) {
      if (state.marks[i] !== 'hidden' && !revealedAt.has(i)) revealedAt.set(i, at);
    }
    const shown = partial.length > 0 ? previewProf(state, partial) : state;
    for (let i = 0; i < shown.words.length; i += 1) {
      if (shown.marks[i] !== 'hidden' && !shownAt.has(i)) shownAt.set(i, at);
    }
    for (const i of state.everRed) if (!redAt.has(i)) redAt.set(i, at);
  };
  for (let now = 0; now <= listened.endedAt; now += TICK_MS) {
    while (g < groups.length && groups[g]![0]!.at <= now) {
      const at = groups[g]![0]!.at;
      for (const event of groups[g]!) {
        if (event.kind === 'words') {
          silence = silence.heard(at);
          state = hearRecital(state, event.words, RULE_OPTIONS);
        } else {
          silence = silence.voice(event.voice, at);
          partial = event.partial;
        }
      }
      note(at);
      if (env.FOLLOW_BENCH_TRACE !== undefined && listened.id === env.FOLLOW_BENCH_TRACE) {
        const said = groups[g]!.flatMap((e) => (e.kind === 'words' ? e.words : []));
        const partialNow = groups[g]!.flatMap((e) =>
          e.kind === 'activity' ? [`~${e.voice ? 'V' : '-'}${e.partial.join(' ')}`] : [],
        );
        console.log(
          `${at} ${said.join(' ')} ${partialNow.join(' ')} -> next ${state.next} sus ${state.suspects} red ${state.everRed.join(',')} marks ${state.marks
            .slice(0, 40)
            .map((m) => m[0])
            .join('')}`,
        );
      }
      g += 1;
    }
    const before = state.hint;
    state = noteSilence(state, silence.silentMs(now));
    if (state.hint > before) {
      hints.push({ at: now, next: state.next, level: state.hint });
      if (speaking(now / 1000)) hintsWhileReciting.push({ at: now, next: state.next });
    }
    note(now);
    if (state.next >= words.length) break;
  }
  return { final: state, revealedAt, shownAt, redAt, hints, hintsWhileReciting };
}

// ---- Scoring ----------------------------------------------------------------------------------

interface ScoreRow {
  id: string;
  cond: string;
  category: string;
  kind: EditKind;
  professional: boolean;
  reader: {
    ok: number;
    followed: number;
    falseRed: { idx: number; word: string; ms: number; heard: string }[];
    lags: number[];
    litLags: number[];
    previewFalse: number;
    errors: number;
    errorsMarked: number;
    recovery: number | null;
    backSteps: number;
    backWords: number;
    /** Words shown lit before the reciter started them (`EARLY_MARGIN_S` aside): the follow ran ahead. */
    early: number;
  };
  prof: {
    ok: number;
    followed: number;
    unaided: number;
    unheard: number;
    falseRed: { idx: number; word: string; heard: string }[];
    hintsWhileReciting: number;
    lags: number[];
    errors: number;
    errorsRed: number;
  } | null;
  suite: { verdict: string; wrongRest: string }[];
  heard: string[];
  passes: number;
}

/** The words given in the 3 s before `at` and the 1.5 s after. */
function heardAround(listened: Listened, at: number): string {
  const words = listened.events
    .filter((e) => e.kind === 'words' && e.at >= at - 3000 && e.at <= at + 1500)
    .flatMap((e) => (e.kind === 'words' ? e.words : []));
  return words.join(' ');
}

/** The reference times are an alignment, off by a few tenths of a second: lit sooner than this before a word starts is running ahead. */
const EARLY_MARGIN_S = 0.5;

function scoreAll(): void {
  const corpus = loadUthmaniCorpus()!;
  const text = new Map(corpus.map((v) => [`${v.surah}:${v.verse}`, v.text]));
  const textOf = (ref: VerseRef) => text.get(`${ref.surah}:${ref.verse}`)!;
  const manifest = JSON.parse(
    fs.readFileSync(
      env.FOLLOW_BENCH_MANIFEST ?? '/home/claude/voice-bench-data/streams/manifest.json',
      'utf8',
    ),
  ) as { streams: Stream[] };
  const streams = new Map(manifest.streams.map((s) => [s.id, s]));
  const refsFile = env.FOLLOW_BENCH_REFS ?? `${work}/refs.json`;
  const refs = (
    fs.existsSync(refsFile) ? JSON.parse(fs.readFileSync(refsFile, 'utf8')) : {}
  ) as Refs;
  const listened = new Map<string, Listened>();
  for (const file of fs.readdirSync(work)) {
    if (file.startsWith(`listen-follow${tag}.`) && file.endsWith('.jsonl')) {
      for (const row of readLines<Listened>(`${work}/${file}`)) listened.set(row.id, row);
    }
  }
  const jobs = jobsOf();
  // Transcription-level mistakes, from each original listening: the middle word of its 2nd verse.
  if (env.FOLLOW_BENCH_SIM !== '0') {
    for (const job of [...jobs]) {
      if (job.edit.kind !== 'orig' || !listened.has(job.id)) continue;
      const stream = streams.get(job.stream)!;
      const v = stream.verses[1] ?? stream.verses[0]!;
      const words = splitVerseWords(textOf(v));
      const word = Math.floor(words.length / 2);
      const earlier = stream.verses
        .slice(0, stream.verses.indexOf(v))
        .flatMap((x) => splitVerseWords(textOf(x)))
        .concat(words.slice(0, word))
        .filter((w) => isSameWordHeard(normalizeArabic(w).join(' '), words[word]!)).length;
      for (const kind of ['sim-skip', 'sim-swap'] as const) {
        const id = `${job.id}|${kind}`;
        const sim = simulate(listened.get(job.id)!, words[word]!, earlier, kind, id);
        if (sim === null) continue;
        listened.set(id, sim);
        jobs.push({ ...job, id, category: 'sim', edit: { kind, verse: v.verse, word } });
      }
    }
  }

  const rows: ScoreRow[] = [];
  for (const job of jobs) {
    const rec = listened.get(job.id);
    const stream = streams.get(job.stream);
    if (rec === undefined || stream === undefined) continue;
    const plan = planOf(job, stream, refs, textOf);
    const okIdx = new Set(plan.recited.filter((r) => r.ok).map((r) => r.idx));
    const reader = runReader(rec, plan.start, textOf);
    const okList = [...okIdx];
    const lastRecitedIdx = Math.max(...plan.recited.map((r) => r.idx));
    const lagsOf = (when: Map<number, number>) =>
      plan.recited
        .filter((r) => r.ok && r.t1 !== null && when.has(r.idx))
        .map((r) => when.get(r.idx)! / 1000 - r.t1!);
    let recovery: number | null = null;
    if (plan.resumeAt >= 0) {
      for (let k = plan.resumeAt; k < plan.recited.length; k += 1) {
        if (reader.lit.has(plan.recited[k]!.idx)) {
          recovery = k - plan.resumeAt;
          break;
        }
      }
    }
    // Le prof: from the stream's first verse to the end of its surah.
    const { surah, verse } = plan.start;
    const recitalWords: string[] = [];
    for (let v = verse; v <= quranStructure.surah(surah).verseCount; v += 1) {
      recitalWords.push(...splitVerseWords(textOf({ surah, verse: v })));
    }
    const sameSurah = stream.verses.every((v) => v.surah === surah);
    const speaking = (s: number) =>
      plan.recited.some((r) => r.t0 !== null && r.t1 !== null && s >= r.t0 && s < r.t1);
    const prof = sameSurah ? runProf(rec, recitalWords, speaking) : null;
    const profOk = okList.filter((i) => i < recitalWords.length);
    const marks = prof?.final.marks ?? [];
    let suite: { verdict: string; wrongRest: string }[] = [];
    if (job.edit.kind === 'orig' && stream.professional && job.tempo === 1) {
      suite = stream.verses.flatMap((v) => {
        const words = splitVerseWords(textOf(v));
        if (words.length < 4 || v.start === null) return [];
        const cutAt = Math.floor(words.length / 2);
        const heard = rec.events
          .filter(
            (e) => e.kind === 'words' && e.at / 1000 > v.start! && e.at / 1000 <= v.end! + 2.5,
          )
          .flatMap((e) => (e.kind === 'words' ? e.words : []));
        const other = stream.verses.find((o) => o.verse !== v.verse);
        const otherRest = other === undefined ? [] : splitVerseWords(textOf(other)).slice(-3);
        const shown = words.slice(0, cutAt);
        return [
          {
            verdict: judgeSpokenContinuation({ shown, rest: words.slice(cutAt, cutAt + 4) }, heard),
            wrongRest:
              otherRest.length >= 2
                ? judgeSpokenContinuation({ shown, rest: otherRest }, heard)
                : 'n/a',
          },
        ];
      });
    }
    rows.push({
      id: job.id,
      cond: job.cond,
      category: job.category,
      kind: job.edit.kind,
      professional: stream.professional,
      reader: {
        ok: okList.length,
        followed: okList.filter((i) => reader.lit.has(i)).length,
        falseRed: okList
          .filter((i) => reader.red.has(i))
          .map((i) => ({
            idx: i,
            word: reader.track[i] ?? '',
            ms: reader.red.get(i)!.ms,
            heard: heardAround(rec, reader.red.get(i)!.at),
          })),
        lags: lagsOf(reader.shownLit),
        litLags: lagsOf(reader.lit),
        previewFalse: [...reader.shownLit.keys()].filter(
          (i) => !reader.lit.has(i) && i <= lastRecitedIdx,
        ).length,
        errors: plan.errors.length,
        errorsMarked: plan.errors.filter((i) => reader.red.has(i)).length,
        recovery: plan.resumeAt >= 0 ? recovery : null,
        backSteps: reader.backSteps,
        backWords: reader.backWords,
        early: plan.recited.filter(
          (r) =>
            r.ok &&
            r.t0 !== null &&
            reader.shownLit.has(r.idx) &&
            reader.shownLit.get(r.idx)! / 1000 < r.t0 - EARLY_MARGIN_S,
        ).length,
      },
      prof:
        prof === null
          ? null
          : {
              ok: profOk.length,
              followed: profOk.filter((i) =>
                ['recited', 'helped', 'corrected', 'unheard'].includes(marks[i]!),
              ).length,
              unaided: profOk.filter((i) => marks[i] === 'recited').length,
              unheard: profOk.filter((i) => marks[i] === 'unheard').length,
              falseRed: profOk
                .filter((i) => prof.final.everRed.includes(i))
                .map((i) => ({
                  idx: i,
                  word: recitalWords[i]!,
                  heard: heardAround(rec, prof.redAt.get(i) ?? 0),
                })),
              hintsWhileReciting: prof.hintsWhileReciting.length,
              lags: plan.recited
                .filter((r) => r.ok && r.t1 !== null && prof.shownAt.has(r.idx))
                .map((r) => prof.shownAt.get(r.idx)! / 1000 - r.t1!),
              errors: plan.errors.length,
              errorsRed: plan.errors.filter((i) => prof.final.everRed.includes(i)).length,
            },
      suite,
      heard: rec.events.flatMap((e) => (e.kind === 'words' ? [e.words.join(' ')] : [])),
      passes: rec.passes.length,
    });
  }
  fs.writeFileSync(
    `${work}/score-follow${tag}${env.FOLLOW_BENCH_SCORE_TAG ?? ''}.json`,
    JSON.stringify(rows, null, 1),
  );
  console.log(report(rows));
}

function report(rows: readonly ScoreRow[]): string {
  const pct = (a: number, b: number) => (b === 0 ? '-' : `${((100 * a) / b).toFixed(1)} %`);
  const s1 = (x: number | null) => (x === null ? '-' : x.toFixed(2));
  const lines: string[] = [];
  const groups: [string, (r: ScoreRow) => boolean][] = [
    ['decent audio (pros: clean, noise10, reverb, fast, slow)', (r) => r.category === 'decent'],
    ['  clean', (r) => r.category === 'decent' && r.cond === 'clean'],
    ['  noise10', (r) => r.category === 'decent' && r.cond === 'noise10'],
    ['  reverb', (r) => r.category === 'decent' && r.cond === 'reverb'],
    ['  fast +20 %', (r) => r.category === 'decent' && r.cond === 'fast'],
    ['  slow -20 %', (r) => r.category === 'decent' && r.cond === 'slow'],
    [
      '  tartil (x0.7, 2-4 s between verses)',
      (r) => r.category === 'decent' && r.cond === 'tartil',
    ],
    ['phone 8 kHz (ordinary readers + pros)', (r) => r.category === 'phone'],
    [
      '  ordinary readers (Faraj, native phone)',
      (r) => r.category === 'phone' && r.cond === 'phone-native',
    ],
    ['  pros through a phone band', (r) => r.category === 'phone' && r.cond === 'phone8k'],
    [
      '  ordinary readers in tartil (x0.7, 2-4 s between verses)',
      (r) => r.category === 'phone' && r.cond === 'tartil-phone',
    ],
  ];
  for (const [name, keep] of groups) {
    const rs = rows.filter(keep);
    if (rs.length === 0) continue;
    const ok = rs.reduce((s, r) => s + r.reader.ok, 0);
    const followed = rs.reduce((s, r) => s + r.reader.followed, 0);
    const fr = rs.reduce((s, r) => s + r.reader.falseRed.length, 0);
    const lags = rs.flatMap((r) => r.reader.lags);
    const pf = rs.reduce((s, r) => s + r.reader.previewFalse, 0);
    const back = rs.reduce((s, r) => s + (r.reader.backWords ?? 0), 0);
    const early = rs.reduce((s, r) => s + (r.reader.early ?? 0), 0);
    const ps = rs.filter((r) => r.prof !== null);
    const pok = ps.reduce((s, r) => s + r.prof!.ok, 0);
    const pfol = ps.reduce((s, r) => s + r.prof!.followed, 0);
    const pun = ps.reduce((s, r) => s + r.prof!.unaided, 0);
    const pfr = ps.reduce((s, r) => s + r.prof!.falseRed.length, 0);
    const ph = ps.reduce((s, r) => s + r.prof!.hintsWhileReciting, 0);
    const plags = ps.flatMap((r) => r.prof!.lags);
    lines.push(
      `${name.padEnd(56)} ${String(rs.length).padStart(3)} rec ${String(ok).padStart(5)} words | ` +
        `READER followed ${pct(followed, ok).padStart(7)} false red ${String(fr).padStart(3)} (${pct(fr, ok)}) ` +
        `lag med ${s1(quantile(lags, 0.5))} p90 ${s1(quantile(lags, 0.9))} (${lags.length}) lit-not-confirmed ${pf} unlit ${back} lit-early ${early} | ` +
        `PROF followed ${pct(pfol, pok)} unaided ${pct(pun, pok)} false red ${pfr} (${pct(pfr, pok)}) ` +
        `hints while reciting ${ph} lag med ${s1(quantile(plags, 0.5))} p90 ${s1(quantile(plags, 0.9))}`,
    );
  }
  const errorRows = rows.filter((r) => r.reader.errors > 0);
  if (errorRows.length > 0) {
    const e = errorRows.reduce((s, r) => s + r.reader.errors, 0);
    const m = errorRows.reduce((s, r) => s + r.reader.errorsMarked, 0);
    const pe = errorRows.filter((r) => r.prof !== null).reduce((s, r) => s + r.prof!.errors, 0);
    const pm = errorRows.filter((r) => r.prof !== null).reduce((s, r) => s + r.prof!.errorsRed, 0);
    const swaps = errorRows.filter((r) => r.kind === 'sim-swap' || r.kind === 'swapword');
    const sm = swaps.reduce((s, r) => s + r.reader.errorsMarked, 0);
    const spm = swaps.filter((r) => r.prof !== null).reduce((s, r) => s + r.prof!.errorsRed, 0);
    const sp = swaps.filter((r) => r.prof !== null).length;
    lines.push(
      `mistakes: reader marks ${m}/${e} (wrong words ${sm}/${swaps.length}); Le prof red ${pm}/${pe} (wrong words ${spm}/${sp})`,
    );
    for (const r of rows.filter((x) =>
      ['skipverse', 'reprise', 'skipword', 'swapword', 'pause'].includes(x.kind),
    )) {
      lines.push(
        `   ${r.id}: reader marked ${r.reader.errorsMarked}/${r.reader.errors} false red ${r.reader.falseRed.length} ` +
          `recovery ${r.reader.recovery} followed ${r.reader.followed}/${r.reader.ok}` +
          (r.prof === null
            ? ''
            : ` | prof red ${r.prof.errorsRed}/${r.prof.errors} false red ${r.prof.falseRed.length} followed ${r.prof.followed}/${r.prof.ok}`),
      );
    }
  }
  const suite = rows.flatMap((r) => r.suite);
  if (suite.length > 0) {
    const count = (k: 'verdict' | 'wrongRest', v: string) => suite.filter((s) => s[k] === v).length;
    lines.push(
      `La suite: ${suite.length} cases right ${count('verdict', 'right')} unsure ${count('verdict', 'unsure')} wrong ${count('verdict', 'wrong')}; ` +
        `wrong continuation accepted ${count('wrongRest', 'right')}`,
    );
  }
  for (const r of rows.filter((x) => x.category !== 'sim')) {
    for (const f of r.reader.falseRed)
      lines.push(
        `   FALSE RED reader ${r.id} #${f.idx} ${f.word} (${(f.ms / 1000).toFixed(1)} s) heard: ${f.heard}`,
      );
    for (const f of r.prof?.falseRed ?? [])
      lines.push(`   FALSE RED prof   ${r.id} #${f.idx} ${f.word} heard: ${f.heard}`);
  }
  return lines.join('\n');
}

describeIf('follow bench', () => {
  if (phases.has('listen')) {
    it(
      'listens to every job with the app engine in follow mode',
      async () => {
        await listenAll();
      },
      48 * 3600 * 1000,
    );
  }
  if (phases.has('score')) {
    it(
      'scores the reader and Le prof',
      () => {
        scoreAll();
      },
      3600 * 1000,
    );
  }
});
