/**
 * The prof-speed bench (docs/DECISIONS.md, D78): how long « Dire la suite » (Le prof, step 3) takes
 * from the end of the spoken answer to its verdict, and whether the verdict is right.
 *
 * Each case is a verse of a recording of the follow bench (`refs.json`: whisper.cpp's DTW times of
 * each word): the app's own exercise (`buildContinuationExercise`: the verse shown up to its cut,
 * the next 2 to 4 words to say), and the audio of those words cut from the recording, after a
 * short quiet (the tap) and followed by the quiet of the room. It goes through the app's real
 * engine in follow mode (as `createRecitalEngine`), on the simulated clock of bench-support, and
 * the screen's own listening logic (`listenForSpokenAnswer`) decides when to judge:
 * - `before`: the logic as it was before D78 (an engine without activity, no early verdict: what
 *   `listenForSpokenAnswer` does for such an engine is the old hook, line for line);
 * - `after`: the logic of D78.
 * Variants: `answer` (only the words asked), `verse` (the reader goes on to the end of the
 * verse), and `wrong` (the audio of another verse's words, judged against this exercise: it must
 * never be judged right).
 *
 *   PROF_BENCH_JOBS=<jobs.jsonl> PROF_BENCH_WORK=<dir> PROF_BENCH_SPEED=iphone|slow|<ms> \
 *     npx jest tools/voice-bench/prof-speed --runInBand
 *
 * Other variables: PROF_BENCH_CONDS, PROF_BENCH_FILTER (job ids), PROF_BENCH_VERSES (verses per
 * recording), PROF_BENCH_VARIANTS, PROF_BENCH_TAG, PROF_BENCH_DRIVER / _MODEL / _CACHE / _REFS,
 * PROF_BENCH_THREADS. The work folder holds `whisper-driver`, `model.bin` and `refs.json`.
 *
 * Skipped unless PROF_BENCH_JOBS is set. Nothing here ships in the app; no audio enters the repo.
 * Writes `prof-speed-<speed><tag>.jsonl` (one line per case and logic) and prints the tables.
 */
import { isQuranWord } from '@/data/quran';
import { createWhisperSpeechEngine } from '@/data/speech/whisper-speech-engine';
import type { SpeechEngine } from '@/domain/listening';
import {
  buildContinuationExercise,
  createSeededRandom,
  judgeSpokenContinuation,
  type ContinuationExercise,
} from '@/domain/memorize';
import { splitVerseWords } from '@/domain/quran';
import { loadUthmaniCorpus } from '@/domain/recognition/test-support/corpus';
import { listenForSpokenAnswer } from '@/features/memorize/spoken-answer-listening';

import { APP_DECODING, createWhisperDriver, fs, readWav, simulateListening } from './bench-support';

const env = process.env;
const describeIf = env.PROF_BENCH_JOBS === undefined ? describe.skip : describe;
const work = env.PROF_BENCH_WORK ?? '/tmp/prof-bench';
const tag = env.PROF_BENCH_TAG ?? '';
const SAMPLE_RATE = 16000;
const CHUNK_MS = 100;
/** Quiet before the answer: the tap, then the first breath. */
const LEAD_MS = 600;
/** Audio kept around the DTW times of the words (they are a little tight). */
const MARGIN_S = 0.15;
/** Longest a case may listen: the first-word limit and more. */
const MAX_LISTEN_MS = 20000;
/** One reading on the simulated iPhone (an estimate, D70) or on the CI's simulator (D72). */
const SPEEDS: Record<string, { fixedMs: number; perWordMs: number }> = {
  iphone: { fixedMs: 350, perWordMs: 20 },
  slow: { fixedMs: 3000, perWordMs: 0 },
};
const LOGICS = ['before', 'after'] as const;
type Logic = (typeof LOGICS)[number];
type Variant = 'answer' | 'verse' | 'wrong';

interface Job {
  id: string;
  stream: string;
  wav: string;
  cond: string;
  category: string;
  tempo: number;
  edit: { kind: string };
}
type Refs = Record<string, Record<string, [number, number][]>>;

interface Case {
  id: string;
  cond: string;
  variant: Variant;
  exercise: ContinuationExercise;
  /** Audio from the recording: [from, to] seconds. */
  from: number;
  to: number;
  /** End of the last word asked, in the case's audio (ms), or null for `wrong`. */
  answerEndMs: number | null;
}

interface Row {
  id: string;
  cond: string;
  variant: Variant;
  logic: Logic;
  speed: string;
  verdict: string;
  /** Verdict time minus the end of the last word asked (ms). */
  waitMs: number | null;
  /** Verdict time minus the end of the audio of the case (ms). */
  afterAudioMs: number;
  readings: number;
  computeMs: number[];
  heard: string;
}

function readLines<T>(file: string): T[] {
  if (!fs.existsSync(file)) return [];
  return fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as T);
}

/** The room's quiet: noise at the level of the recording's quietest tenth (as the follow bench). */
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

function casesOf(job: Job, refs: Refs, textOf: (surah: number, verse: number) => string[]): Case[] {
  const timed = refs[job.stream];
  if (timed === undefined) return [];
  const verses = Object.entries(timed)
    .map(([key, words]) => {
      const [surah, verse] = key.split(':').map(Number) as [number, number];
      return { surah, verse, words };
    })
    .filter(({ surah, verse, words }) => textOf(surah, verse).length === words.length);
  const built = verses.flatMap((v) => {
    const surahText = { surah: v.surah, verses: allVerses(v.surah, textOf) };
    const exercise = buildContinuationExercise(surahText, v.verse, createSeededRandom(v.verse));
    if (exercise === null) return [];
    const first = exercise.shown.length;
    const last = first + exercise.rest.length - 1;
    const start = v.words[first]?.[0];
    const end = v.words[last]?.[1];
    const verseEnd = v.words[v.words.length - 1]?.[1];
    if (start === undefined || end === undefined || verseEnd === undefined) return [];
    return [{ v, exercise, start, end, verseEnd, isLast: last === v.words.length - 1 }];
  });
  const cases: Case[] = [];
  for (const b of built) {
    const from = Math.max(0, b.start - MARGIN_S);
    const base = `${job.id}|${b.v.surah}:${b.v.verse}`;
    const answerEndMs = LEAD_MS + (b.end - from) * 1000;
    cases.push({
      id: base,
      cond: job.cond,
      variant: 'answer',
      exercise: b.exercise,
      from,
      to: b.end + MARGIN_S,
      answerEndMs,
    });
    if (!b.isLast) {
      cases.push({
        id: `${base}|verse`,
        cond: job.cond,
        variant: 'verse',
        exercise: b.exercise,
        from,
        to: b.verseEnd + MARGIN_S,
        answerEndMs,
      });
    }
    // Another verse's words said instead of these: never right.
    const restKey = b.exercise.rest.join(' ');
    const other = built.find(
      (o) => o !== b && o.exercise.rest.join(' ') !== restKey && o.v.surah === b.v.surah,
    );
    if (other !== undefined) {
      cases.push({
        id: `${base}|wrong`,
        cond: job.cond,
        variant: 'wrong',
        exercise: b.exercise,
        from: Math.max(0, other.start - MARGIN_S),
        to: other.end + MARGIN_S,
        answerEndMs: null,
      });
    }
  }
  return cases;
}

const surahCache = new Map<number, string[]>();
function allVerses(surah: number, textOf: (surah: number, verse: number) => string[]): string[] {
  const known = surahCache.get(surah);
  if (known !== undefined) return known;
  const verses: string[] = [];
  for (let verse = 1; textOf(surah, verse).length > 0; verse += 1) {
    verses.push(textOf(surah, verse).join(' '));
  }
  surahCache.set(surah, verses);
  return verses;
}

/** The verdict each logic's screen gives: since D78 only words of the Quran prove a wrong answer. */
function verdictOf(logic: Logic, exercise: ContinuationExercise, heard: readonly string[]): string {
  return logic === 'before'
    ? judgeSpokenContinuation(exercise, heard)
    : judgeSpokenContinuation(exercise, heard, { isQuranWord });
}

/** Rows written before the verdict of D78 (`PROF_BENCH_RESCORE=1`): judged again from their words. */
function rescored(rows: readonly Row[], textOf: (surah: number, verse: number) => string[]): Row[] {
  return rows.map((row) => {
    if (row.verdict !== 'right' && row.verdict !== 'wrong' && row.verdict !== 'unsure') return row;
    const [surah, verse] = row.id.split('|')[2]!.split(':').map(Number) as [number, number];
    const surahText = { surah, verses: allVerses(surah, textOf) };
    const exercise = buildContinuationExercise(surahText, verse, createSeededRandom(verse))!;
    const heard = row.heard === '' ? [] : row.heard.split(' ');
    return { ...row, verdict: verdictOf(row.logic, exercise, heard) };
  });
}

/** Without its activity, the engine is judged by the logic of before D78 (see the header). */
function withoutActivity(engine: SpeechEngine): SpeechEngine {
  return {
    getMicrophonePermission: () => engine.getMicrophonePermission(),
    requestMicrophonePermission: () => engine.requestMicrophonePermission(),
    start: () => engine.start(),
    stop: () => engine.stop(),
    finish: engine.finish?.bind(engine),
    onLevel: (listener) => engine.onLevel(listener),
    onWords: (listener) => engine.onWords(listener),
    onEnd: (listener) => engine.onEnd(listener),
  };
}

async function runAll(): Promise<void> {
  const speedName = env.PROF_BENCH_SPEED ?? 'iphone';
  const latency = SPEEDS[speedName] ?? { fixedMs: Number(speedName), perWordMs: 0 };
  const corpus = loadUthmaniCorpus()!;
  const text = new Map(corpus.map((v) => [`${v.surah}:${v.verse}`, splitVerseWords(v.text)]));
  const textOf = (surah: number, verse: number) => text.get(`${surah}:${verse}`) ?? [];
  const refs = JSON.parse(
    fs.readFileSync(env.PROF_BENCH_REFS ?? `${work}/refs.json`, 'utf8'),
  ) as Refs;
  const conds = new Set((env.PROF_BENCH_CONDS ?? 'clean,noise10,phone8k,phone-native').split(','));
  const filter = env.PROF_BENCH_FILTER === undefined ? null : new RegExp(env.PROF_BENCH_FILTER);
  const perStream = Number(env.PROF_BENCH_VERSES ?? 3);
  const variants = new Set((env.PROF_BENCH_VARIANTS ?? 'answer,verse,wrong').split(','));
  const jobFiles: string[] = (env.PROF_BENCH_JOBS ?? '').split(',');
  const jobs = jobFiles
    .flatMap((file) => readLines<Job>(file))
    .filter((job) => job.edit.kind === 'orig' && job.tempo === 1 && conds.has(job.cond))
    .filter((job) => filter === null || filter.test(job.id))
    .filter((job) => fs.existsSync(job.wav));
  const out = `${work}/prof-speed-${speedName}${tag}.jsonl`;
  const done = new Set(readLines<Row>(out).map((row) => `${row.id}|${row.logic}`));
  const driver = createWhisperDriver(
    env.PROF_BENCH_DRIVER ?? `${work}/whisper-driver`,
    env.PROF_BENCH_MODEL ?? `${work}/model.bin`,
    env.PROF_BENCH_CACHE ?? `${work}/cache-prof.jsonl`,
  );
  const decoding = { ...APP_DECODING, threads: Number(env.PROF_BENCH_THREADS ?? 2) };
  const seen = new Set<string>();
  try {
    for (const job of jobs) {
      // One job per stream and condition (jobs.jsonl and jobs83.jsonl overlap).
      if (seen.has(job.id)) continue;
      seen.add(job.id);
      const recording = readWav(job.wav);
      const chunkSamples = (SAMPLE_RATE * CHUNK_MS) / 1000;
      const keptVerses = new Set<string>();
      for (const c of casesOf(job, refs, textOf)) {
        if (!variants.has(c.variant)) continue;
        const verseKey = c.id.split('|').slice(0, 3).join('|');
        if (!keptVerses.has(verseKey)) {
          if (keptVerses.size >= perStream) continue;
          keptVerses.add(verseKey);
        }
        // The same quiet for every logic: the noise after the voice changes what Whisper reads.
        const leadQuiet = quietOf(recording, chunkSamples);
        const lead: Int16Array[] = [];
        for (let ms = 0; ms < LEAD_MS; ms += CHUNK_MS) lead.push(leadQuiet());
        const said = recording.subarray(
          Math.floor(c.from * SAMPLE_RATE),
          Math.min(recording.length, Math.floor(c.to * SAMPLE_RATE)),
        );
        const audio = new Int16Array(lead.length * lead[0]!.length + said.length);
        lead.forEach((chunk, i) => audio.set(chunk, i * chunk.length));
        audio.set(said, lead.length * lead[0]!.length);
        const audioEndMs = (audio.length * 1000) / SAMPLE_RATE;
        for (const logic of LOGICS) {
          if (done.has(`${c.id}|${logic}`)) continue;
          let verdictAt: number | null = null;
          let heard: readonly string[] = [];
          let outcome = 'none';
          const computeMs: number[] = [];
          const listened = await simulateListening({
            createEngine: (capture, transcriber, timers) =>
              createWhisperSpeechEngine({ capture, transcriber, mode: 'follow', timers }),
            audio,
            quiet: quietOf(recording, chunkSamples),
            chunkMs: CHUNK_MS,
            sampleRate: SAMPLE_RATE,
            read: async (samples) => {
              const reading = await driver.transcribe(samples, decoding);
              if (!reading.cached) computeMs.push(reading.ms);
              return reading;
            },
            latency,
            maxMs: MAX_LISTEN_MS,
            observe: (engine, clock) => {
              // The engine is already started by the simulation: the screen's logic only listens.
              const screenEngine: SpeechEngine = {
                ...(logic === 'before' ? withoutActivity(engine) : engine),
                getMicrophonePermission: async () => 'granted',
                requestMicrophonePermission: async () => 'granted',
                start: async () => undefined,
              };
              listenForSpokenAnswer({
                engine: screenEngine,
                isComplete:
                  logic === 'before'
                    ? () => false
                    : (words) => judgeSpokenContinuation(c.exercise, words) === 'right',
                timers: clock,
                onDone: (end, words) => {
                  verdictAt = clock.now();
                  heard = words;
                  outcome = end;
                },
              });
              return () => verdictAt !== null;
            },
          });
          const at = verdictAt ?? listened.endedAt;
          if (env.PROF_BENCH_TRACE !== undefined && c.id.includes(env.PROF_BENCH_TRACE)) {
            console.warn(
              JSON.stringify({ id: c.id, logic, answerEndMs: c.answerEndMs, at, audioEndMs }),
              (listened.events ?? []).map((e) => JSON.stringify(e)).join('\n'),
              listened.passes.map((p) => JSON.stringify(p)).join('\n'),
            );
          }
          const row: Row = {
            id: c.id,
            cond: c.cond,
            variant: c.variant,
            logic,
            speed: speedName,
            verdict: outcome === 'heard' ? verdictOf(logic, c.exercise, heard) : outcome,
            waitMs: c.answerEndMs === null ? null : at - c.answerEndMs,
            afterAudioMs: at - audioEndMs,
            readings: listened.passes.length,
            computeMs,
            heard: heard.join(' '),
          };
          fs.appendFileSync(out, `${JSON.stringify(row)}\n`);
        }
      }
    }
  } finally {
    driver.close();
  }
  const rows = readLines<Row>(out);
  console.log(report(env.PROF_BENCH_RESCORE === '1' ? rescored(rows, textOf) : rows));
}

const quantile = (values: readonly number[], q: number): number | null => {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1))]!;
};

function report(rows: readonly Row[]): string {
  const s = (ms: number | null) => (ms === null ? '-' : (ms / 1000).toFixed(2));
  const lines: string[] = [];
  const groups: [string, (row: Row) => boolean][] = [
    ['all', () => true],
    ['clean (pros)', (row) => row.cond === 'clean'],
    ['noise 10 dB (pros)', (row) => row.cond === 'noise10'],
    ['phone 8 kHz (pros)', (row) => row.cond === 'phone8k'],
    ['phone, ordinary readers', (row) => row.cond === 'phone-native'],
  ];
  for (const variant of ['answer', 'verse', 'wrong'] as const) {
    lines.push(`\n== ${variant} ==`);
    lines.push('group | logic | n | right | unsure | wrong | median s | p90 s | readings');
    for (const [name, keep] of groups) {
      for (const logic of LOGICS) {
        const kept = rows.filter(
          (row) => row.variant === variant && row.logic === logic && keep(row),
        );
        if (kept.length === 0) continue;
        const count = (verdict: string) => kept.filter((row) => row.verdict === verdict).length;
        const waits = kept.map((row) => row.waitMs ?? row.afterAudioMs);
        lines.push(
          `${name} | ${logic} | ${kept.length} | ${count('right')} | ${count('unsure')} | ` +
            `${count('wrong')} | ${s(quantile(waits, 0.5))} | ${s(quantile(waits, 0.9))} | ` +
            `${(kept.reduce((sum, row) => sum + row.readings, 0) / kept.length).toFixed(1)}`,
        );
      }
    }
  }
  // Same case, both logics: verdicts that changed.
  const byCase = new Map<string, Partial<Record<Logic, Row>>>();
  for (const row of rows) byCase.set(row.id, { ...byCase.get(row.id), [row.logic]: row });
  const changed = [...byCase.values()].filter(
    (pair) =>
      pair.before !== undefined &&
      pair.after !== undefined &&
      pair.before.verdict !== pair.after.verdict,
  );
  lines.push(`\nverdicts changed: ${changed.length}`);
  for (const pair of changed) {
    lines.push(`  ${pair.before!.id}: ${pair.before!.verdict} -> ${pair.after!.verdict}`);
  }
  const compute = rows.flatMap((row) => row.computeMs);
  lines.push(
    `\nreadings computed on this machine: ${compute.length}, median ${s(quantile(compute, 0.5))} s, p90 ${s(quantile(compute, 0.9))} s`,
  );
  return lines.join('\n');
}

describeIf('prof-speed bench (D78)', () => {
  it(
    'times « Dire la suite » from the end of the answer to the verdict, before and after',
    async () => {
      await runAll();
    },
    48 * 3600 * 1000,
  );
});
