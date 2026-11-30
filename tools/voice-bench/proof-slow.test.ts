/**
 * The iOS check's voice proof (src/features/screen-check/voice-proof-run.ts) on a virtual clock
 * (D73): the CI clips played to the app's real engine (`whisper-speech-engine.ts`), the real
 * search and the real audio check (`held-check.ts`), with the bench's whisper.cpp driver for the
 * texts and held readings, and each native call given the time it takes in the CI simulator
 * (`VOICE_PROOF_READ_MS`, 3 000 ms by default, D72; `VOICE_PROOF_CHECK_MS`, 7 000 ms) instead of
 * this computer's time. Native calls run one at a time, as whisper.rn runs them. The same timing
 * therefore gives the same listening, whatever this computer's speed: what happened in the CI
 * can be replayed, and every timing nearby tried. Skipped unless VOICE_PROOF_CLIPS is set.
 *
 *   VOICE_PROOF_CLIPS=<folder of 16 kHz mono <id>__<s>-<a>-<b>.wav> \
 *   VOICE_PROOF_DRIVER=<whisper-driver> VOICE_PROOF_MODEL=<ggml model> WHISPER_DRIVER_FLASH_ATTN=0 \
 *   [VOICE_PROOF_READ_MS=3000,1000] [VOICE_PROOF_CHECK_MS=7000,3000] [VOICE_PROOF_FILTER=faraj-15] \
 *   npx jest tools/voice-bench/proof-slow --runInBand
 *
 * Held readings are kept in VOICE_PROOF_HELD_CACHE (default /tmp/proof-slow-held.jsonl). Writes the
 * proof's lines and a trace of every native call to VOICE_PROOF_OUT (default /tmp/proof-slow.txt).
 */
import type { AudioCapture, AudioListeners } from '@/data/speech/whisper-speech-engine';
import { createWhisperSpeechEngine } from '@/data/speech/whisper-speech-engine';
import { AUDIO_CHECK, type HeldReading, type SpeechEngine } from '@/domain/listening';
import { createVerseIndex } from '@/domain/recognition';
import { loadUthmaniCorpus } from '@/domain/recognition/test-support/corpus';
import type { HeldTexts } from '@/features/listening/held-check';
import {
  describeResult,
  proofClipOf,
  runVoiceProof,
  type ProofResult,
} from '@/features/screen-check/voice-proof-run';

import {
  APP_DECODING,
  createVirtualClock,
  createWhisperDriver,
  fs,
  readWav,
} from './bench-support';

const env = process.env;
const clipsDir = env.VOICE_PROOF_CLIPS;
const describeSlow = clipsDir === undefined ? describe.skip : describe;
const out = env.VOICE_PROOF_OUT ?? '/tmp/proof-slow.txt';
const heldCacheFile = env.VOICE_PROOF_HELD_CACHE ?? '/tmp/proof-slow-held.jsonl';
const CHUNK_MS = 100;
const SAMPLE_RATE = 16000;
/** After the file, the quiet of the room (the check build's capture of a file). */
const QUIET_AFTER_MS = 8000;
/** The virtual clock never runs past this, whatever happens. */
const MAX_CLOCK_MS = 120_000;

const numbers = (value: string | undefined, fallback: number[]): number[] =>
  value === undefined ? fallback : value.split(',').map(Number);

const crypto = jest.requireActual<{
  createHash(algorithm: string): {
    update(data: Uint8Array | string): { update(d: Uint8Array | string): unknown };
    digest(encoding: 'hex'): string;
  };
}>('crypto');

function keyOf(samples: Int16Array, texts: readonly string[], minLetters: number): string {
  const hash = crypto.createHash('sha1');
  hash.update(new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength));
  hash.update(texts.join('\f'));
  hash.update(String(minLetters));
  return hash.digest('hex');
}

/** Where `part` starts in `whole`, in ms, looked for at each chunk; -1 if nowhere. */
function offsetIn(whole: Int16Array, part: Int16Array): number {
  const step = (SAMPLE_RATE * CHUNK_MS) / 1000;
  const probe = Math.min(part.length, step);
  for (let at = 0; at + probe <= whole.length; at += step) {
    let same = true;
    for (let i = 0; i < probe && same; i += 1) same = whole[at + i] === part[i];
    if (same) return (at * 1000) / SAMPLE_RATE;
  }
  return -1;
}

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
const settleMany = async () => {
  for (let i = 0; i < 8; i += 1) await settle();
};

interface TraceLine {
  kind: 'read' | 'held';
  start: number;
  end: number;
  audioMs: number;
  /** Where the audio starts in the clip, in ms (-1: not found). */
  fromMs?: number;
  text?: string;
  texts?: number;
  readings?: HeldReading[];
}

describeSlow('voice proof on a virtual clock (CI timing)', () => {
  it('replays every clip at every timing asked', async () => {
    const index = createVerseIndex(loadUthmaniCorpus() ?? []);
    const imlaei = JSON.parse(fs.readFileSync('assets/data/verses/imlaei.json', 'utf8')) as Record<
      string,
      string[]
    >;
    const texts: HeldTexts = {
      text: ({ surah, verse }) => imlaei[String(surah)]?.[verse - 1],
      verseCount: (surah) => imlaei[String(surah)]?.length ?? 0,
    };
    const driver = createWhisperDriver(
      env.VOICE_PROOF_DRIVER!,
      env.VOICE_PROOF_MODEL!,
      env.VOICE_PROOF_CACHE ?? '/tmp/proof-slow-cache.jsonl',
    );
    const heldCache = new Map<string, HeldReading[]>();
    if (fs.existsSync(heldCacheFile)) {
      for (const line of fs.readFileSync(heldCacheFile, 'utf8').split('\n')) {
        if (line.trim() === '') continue;
        const entry = JSON.parse(line) as { key: string; readings: HeldReading[] };
        heldCache.set(entry.key, entry.readings);
      }
    }
    const threads = Number(env.VOICE_PROOF_THREADS ?? APP_DECODING.threads);
    const filter = env.VOICE_PROOF_FILTER;
    const clips = fs
      .readdirSync(clipsDir!)
      .sort()
      .filter((name) => filter === undefined || name.includes(filter))
      .map((name) => proofClipOf(name, `${clipsDir}/${name}`))
      .filter((clip): clip is NonNullable<typeof clip> => clip !== null);
    const readTimes = numbers(env.VOICE_PROOF_READ_MS, [3000]);
    const checkTimes = numbers(env.VOICE_PROOF_CHECK_MS, [7000]);
    const lines: string[] = [];
    // VOICE_PROOF_SEEDS=N: N more runs per timing, each native call taking a random time around
    // it (reading ±VOICE_PROOF_JITTER_MS, default 400; check from half to twice its time).
    const seeds = Number(env.VOICE_PROOF_SEEDS ?? 0);
    const jitter = Number(env.VOICE_PROOF_JITTER_MS ?? 400);

    for (const readMs of readTimes) {
      for (const checkMs of checkTimes) {
        for (let seed = 0; seed <= seeds; seed += 1)
          for (const clip of clips) {
            let state = seed * 7919 + 17;
            const random = () => {
              state = (Math.imul(state, 1103515245) + 12345) >>> 0;
              return state / 2 ** 32;
            };
            const timeOf = (kind: 'read' | 'held') => {
              if (seed === 0) return kind === 'read' ? readMs : checkMs;
              if (kind === 'read') return Math.round(readMs + (random() * 2 - 1) * jitter);
              return Math.round(checkMs * (0.5 + random() * 1.5));
            };
            const audio = readWav(clip.path);
            const clock = createVirtualClock();
            const trace: TraceLine[] = [];
            // Native calls, one at a time (whisper.rn's queue): each takes its CI time.
            interface Job {
              kind: 'read' | 'held';
              ms: number;
              compute: () => Promise<unknown>;
              resolve: (value: unknown) => void;
              line: TraceLine;
            }
            const queue: Job[] = [];
            let running: { job: Job; endsAt: number; value: Promise<unknown> } | null = null;
            const startNext = () => {
              if (running !== null || queue.length === 0) return;
              const job = queue.shift()!;
              job.line.start = clock.now();
              running = { job, endsAt: clock.now() + job.ms, value: job.compute() };
            };
            const enqueue = <T>(
              kind: 'read' | 'held',
              ms: number,
              line: TraceLine,
              compute: () => Promise<T>,
            ) =>
              new Promise<T>((resolve) => {
                queue.push({
                  kind,
                  ms: seed === 0 ? ms : timeOf(kind),
                  compute,
                  resolve: resolve as (v: unknown) => void,
                  line,
                });
                trace.push(line);
                startNext();
              });
            let listeners: AudioListeners | null = null;
            const capture: AudioCapture = {
              getPermission: async () => 'granted',
              requestPermission: async () => 'granted',
              async start(given) {
                listeners = given;
              },
              async stop() {
                listeners = null;
              },
            };
            let done = false;
            let result: ProofResult | null = null;
            const proof = runVoiceProof({
              clips: [clip],
              loadIndex: async () => index,
              loadHeldTexts: async () => texts,
              now: () => clock.now(),
              log: () => undefined,
              clipTimeoutMs: 10 * 60 * 60 * 1000,
              createEngine(_clip, onReading, onHeldReading): SpeechEngine {
                return createWhisperSpeechEngine({
                  capture,
                  mode: 'search',
                  timers: clock,
                  transcriber: {
                    prepare: async () => undefined,
                    async transcribe(samples) {
                      const started = clock.now();
                      const line: TraceLine = {
                        kind: 'read',
                        start: 0,
                        end: 0,
                        audioMs: (samples.length * 1000) / SAMPLE_RATE,
                        fromMs: offsetIn(audio, samples),
                      };
                      const text = await enqueue('read', readMs, line, async () => {
                        const reading = await driver.transcribe(samples, {
                          ...APP_DECODING,
                          threads,
                        });
                        return reading.text;
                      });
                      line.text = text;
                      onReading(clock.now() - started);
                      return text;
                    },
                    async readHeld(samples, heldTexts, minLetters) {
                      const started = clock.now();
                      const line: TraceLine = {
                        kind: 'held',
                        start: 0,
                        end: 0,
                        audioMs: (samples.length * 1000) / SAMPLE_RATE,
                        texts: heldTexts.length,
                      };
                      const readings = await enqueue('held', checkMs, line, async () => {
                        const key = keyOf(samples, heldTexts, minLetters);
                        const hit = heldCache.get(key);
                        if (hit !== undefined) return hit;
                        const answer = await driver.held(samples, heldTexts, {
                          ...AUDIO_CHECK.read,
                          minLetters,
                          threads,
                        });
                        const got = answer.readings.map((r) => ({
                          text: r.text,
                          cost: r.cost,
                          letters: r.letters,
                          freeLetters: r.freeLetters,
                          abandoned: r.abandoned,
                        }));
                        heldCache.set(key, got);
                        fs.appendFileSync(
                          heldCacheFile,
                          `${JSON.stringify({ key, readings: got })}\n`,
                        );
                        return got;
                      });
                      line.readings = readings;
                      onHeldReading(clock.now() - started);
                      return readings;
                    },
                  },
                });
              },
            }).then((results) => {
              result = results[0] ?? null;
              done = true;
            });

            // The clock: each 100 ms, the native call that is over gives its answer, then a chunk.
            for (let time = 0; !done && time <= MAX_CLOCK_MS; time += CHUNK_MS) {
              for (;;) {
                const current = running as {
                  job: Job;
                  endsAt: number;
                  value: Promise<unknown>;
                } | null;
                if (current === null || current.endsAt > time) break;
                const value = await current.value;
                clock.advanceTo(current.endsAt);
                current.job.line.end = current.endsAt;
                running = null;
                current.job.resolve(value);
                await settleMany();
                startNext();
              }
              clock.advanceTo(time);
              const offset = (time / 1000) * SAMPLE_RATE;
              const chunkSamples = (SAMPLE_RATE * CHUNK_MS) / 1000;
              if (
                listeners !== null &&
                time <= (audio.length * 1000) / SAMPLE_RATE + QUIET_AFTER_MS
              ) {
                const piece =
                  offset + chunkSamples <= audio.length
                    ? audio.slice(offset, offset + chunkSamples)
                    : new Int16Array(chunkSamples);
                (listeners as AudioListeners).onAudio(piece);
              }
              await settleMany();
              if (running === null) startNext();
            }
            await proof;
            const final = result as ProofResult | null;
            const line = final === null ? `${clip.name}: no result` : describeResult(final);
            lines.push(`read ${readMs} ms, check ${checkMs} ms, seed ${seed} | ${line}`);
            lines.push(`  trace ${JSON.stringify(trace)}`);
          }
      }
    }
    driver.close();
    fs.writeFileSync(out, `${lines.join('\n')}\n`);
  }, 7_200_000);

  /**
   * VOICE_PROOF_SWEEP=<ms where the phrase starts>: every audio check the listening could make on
   * the clip, whatever the timing: the open phrase's audio cut at each chunk (from 1.2 s), its free
   * reading, and each first k words of that reading as the words heard. Any announcement of
   * another passage is written to VOICE_PROOF_OUT.
   */
  const sweepFrom = env.VOICE_PROOF_SWEEP;
  (sweepFrom === undefined ? it.skip : it)(
    'tries every check the listening could make',
    async () => {
      const { whisperWords } = jest.requireActual<typeof import('@/data/speech/transcript')>(
        '@/data/speech/transcript',
      );
      const { checkHeardWords } = jest.requireActual<
        typeof import('@/features/listening/held-check')
      >('@/features/listening/held-check');
      const index = createVerseIndex(loadUthmaniCorpus() ?? []);
      const imlaei = JSON.parse(
        fs.readFileSync('assets/data/verses/imlaei.json', 'utf8'),
      ) as Record<string, string[]>;
      const texts: HeldTexts = {
        text: ({ surah, verse }) => imlaei[String(surah)]?.[verse - 1],
        verseCount: (surah) => imlaei[String(surah)]?.length ?? 0,
      };
      const driver = createWhisperDriver(
        env.VOICE_PROOF_DRIVER!,
        env.VOICE_PROOF_MODEL!,
        env.VOICE_PROOF_CACHE ?? '/tmp/proof-slow-cache.jsonl',
      );
      const heldCache = new Map<string, HeldReading[]>();
      if (fs.existsSync(heldCacheFile)) {
        for (const line of fs.readFileSync(heldCacheFile, 'utf8').split('\n')) {
          if (line.trim() === '') continue;
          const entry = JSON.parse(line) as { key: string; readings: HeldReading[] };
          heldCache.set(entry.key, entry.readings);
        }
      }
      const threads = Number(env.VOICE_PROOF_THREADS ?? APP_DECODING.threads);
      const name = fs.readdirSync(clipsDir!).find((n) => n.includes(env.VOICE_PROOF_FILTER ?? ''))!;
      const clip = proofClipOf(name, `${clipsDir}/${name}`)!;
      const whole = readWav(clip.path);
      const from = (Number(sweepFrom) * SAMPLE_RATE) / 1000;
      const minMs = Number(env.VOICE_PROOF_SWEEP_MIN_MS ?? 1200);
      const maxMs = Number(env.VOICE_PROOF_SWEEP_MAX_MS ?? 10300);
      const lines: string[] = [];
      const covers = (s: number, v: number) => s === clip.surah && v <= clip.lastVerse;
      for (let ms = minMs; ms <= maxMs; ms += CHUNK_MS) {
        const audio = new Int16Array((ms * SAMPLE_RATE) / 1000);
        audio.set(whole.subarray(from, Math.min(whole.length, from + audio.length)));
        const reading = await driver.transcribe(audio, { ...APP_DECODING, threads });
        const words = whisperWords(reading.text);
        const engine = {
          async checkHeard(
            heldTexts: readonly string[],
            same?: { audio?: unknown; freeText: string },
          ) {
            const freeText = same?.freeText ?? reading.text;
            const { minLettersFor } =
              jest.requireActual<typeof import('@/domain/listening')>('@/domain/listening');
            const minLetters = minLettersFor(freeText);
            const key = keyOf(audio, heldTexts, minLetters);
            let got = heldCache.get(key);
            if (got === undefined) {
              const answer = await driver.held(audio, heldTexts, {
                ...AUDIO_CHECK.read,
                minLetters,
                threads,
              });
              got = answer.readings.map((r) => ({
                text: r.text,
                cost: r.cost,
                letters: r.letters,
                freeLetters: r.freeLetters,
                abandoned: r.abandoned,
              }));
              heldCache.set(key, got);
              fs.appendFileSync(heldCacheFile, `${JSON.stringify({ key, readings: got })}\n`);
            }
            calls.push({ texts: heldTexts.length, readings: got, freeText });
            return { readings: got, freeText, audio };
          },
        } as unknown as SpeechEngine;
        const calls: { texts: number; readings: HeldReading[]; freeText: string }[] = [];
        for (let k = AUDIO_CHECK.minWords; k <= words.length; k += 1) {
          for (const last of env.VOICE_PROOF_SWEEP_SECOND === '1' ? [false, true] : [false]) {
            const heard = words.slice(0, k);
            calls.length = 0;
            const result = await checkHeardWords(engine, index, texts, heard, {
              secondChance: last,
            });
            if (env.VOICE_PROOF_SWEEP_DETAIL === '1') {
              const { letterCount, audioCheckCandidates } = jest.requireActual<
                typeof import('@/domain/listening/audio-check')
              >('@/domain/listening/audio-check');
              const first = calls[0];
              if (first !== undefined) {
                const live = first.readings.filter((r) => !r.abandoned);
                const costs = live.map((r) => Math.round(r.cost)).sort((a, b) => a - b);
                const heardLetters = letterCount(first.freeText);
                fs.appendFileSync(
                  out,
                  `DETAIL audio ${ms} k ${k}${last ? ' last' : ''} cands ${first.readings.length} live ${live.length} ` +
                    `costs ${costs.join(',')} heard letters ${heardLetters} base allowed ${Math.round(10 + 0.5 * heardLetters)}` +
                    ` -> ${result === null ? 'null' : result.status}` +
                    ` | cands ${audioCheckCandidates(index, heard, texts.verseCount)
                      .map((c) => `${c.first.surah}:${c.first.verse}-${c.last.verse}`)
                      .join(' ')}` +
                    ` | held ${first.readings.map((r) => `${Math.round(r.cost)}${r.abandoned ? 'x' : ''}:${r.letters}:${r.text}`).join(' / ')} | free ${first.freeText}\n`,
                );
              }
            }
            if (result === null || result.status !== 'found') continue;
            const c = result.candidates[0]!;
            const right = covers(c.start.surah, c.start.verse) || covers(c.end.surah, c.end.verse);
            const line =
              `${right ? 'RIGHT' : 'WRONG'} audio ${ms} ms, ${k}/${words.length} words` +
              `${last ? ' (last check)' : ''}: ${c.start.surah}:${c.start.verse}-${c.end.surah}:${c.end.verse}` +
              ` | words ${heard.join(' ')} | free ${reading.text}`;
            lines.push(line);
            fs.appendFileSync(out, `${line}\n`);
          }
        }
      }
      driver.close();
      fs.appendFileSync(out, `sweep done, ${lines.length} answers\n`);
    },
    7_200_000,
  );
});
