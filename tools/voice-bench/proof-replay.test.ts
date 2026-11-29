/**
 * The iOS check's voice proof (src/features/screen-check/voice-proof-run.ts), replayed on this
 * computer: the same clips played in real time to the app's real engine
 * (`whisper-speech-engine.ts`), the real passage search and the real audio check
 * (`held-check.ts`), with the bench's whisper.cpp driver (the app's whisper.cpp, on this
 * processor) in place of whisper.rn. Each reading and each held reading is timed as the check
 * build times them (`createFileSpeechEngine`: from the call until the answer, so a reading that
 * waits behind an audio check counts the wait). Skipped unless VOICE_PROOF_CLIPS is set.
 *
 *   VOICE_PROOF_CLIPS=<folder of 16 kHz mono <id>__<s>-<a>-<b>.wav> \
 *   VOICE_PROOF_DRIVER=<whisper-driver> VOICE_PROOF_MODEL=<ggml model> \
 *   [WHISPER_DRIVER_FLASH_ATTN=0] [VOICE_PROOF_ENGINE='{"maxCheckMs":1}'] \
 *   npx jest tools/voice-bench/proof-replay --runInBand
 *
 * Writes the proof's own lines (`describeResult`), then one JSON line of every timing, to
 * VOICE_PROOF_OUT (default /tmp/proof-replay.txt).
 */
import type { AudioCapture } from '@/data/speech/whisper-speech-engine';
import type { SpeechEngine } from '@/domain/listening';
import { createVerseIndex } from '@/domain/recognition';
import { loadUthmaniCorpus } from '@/domain/recognition/test-support/corpus';
import type { HeldTexts } from '@/features/listening/held-check';

import { APP_DECODING, createWhisperDriver, fs, readWav } from './bench-support';

const env = process.env;
const clipsDir = env.VOICE_PROOF_CLIPS;
const describeReplay = clipsDir === undefined ? describe.skip : describe;
const out = env.VOICE_PROOF_OUT ?? '/tmp/proof-replay.txt';

/** A short fingerprint of samples or texts, to see the checks that read the same thing again. */
function fingerprint(values: ArrayLike<number>): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < values.length; i += 1) {
    hash ^= values[i]! & 0xffff;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `${values.length}:${hash.toString(16)}`;
}

/** As the native module plays a file: chunks in real time, then 8 s of a quiet room. */
function fileCapture(audio: Int16Array, chunkMs: number, sampleRate: number): AudioCapture {
  let timer: ReturnType<typeof setInterval> | null = null;
  const chunk = (sampleRate * chunkMs) / 1000;
  const tail = 8 * sampleRate;
  return {
    getPermission: async () => 'granted',
    requestPermission: async () => 'granted',
    async start(listeners) {
      let offset = 0;
      timer = setInterval(() => {
        if (offset >= audio.length + tail) {
          if (timer !== null) clearInterval(timer);
          timer = null;
          return;
        }
        const piece =
          offset < audio.length ? audio.slice(offset, offset + chunk) : new Int16Array(chunk);
        const full = piece.length === chunk ? piece : new Int16Array(chunk);
        if (piece.length !== chunk) full.set(piece);
        offset += chunk;
        listeners.onAudio(full);
      }, chunkMs);
    },
    async stop() {
      if (timer !== null) clearInterval(timer);
      timer = null;
    },
  };
}

describeReplay('voice proof, replayed on this computer', () => {
  it('plays every clip to the app engine and times each reading', async () => {
    const engineOverrides = JSON.parse(env.VOICE_PROOF_ENGINE ?? '{}') as Record<string, number>;
    jest.doMock('@/data/speech/config', () => {
      const actual =
        jest.requireActual<typeof import('@/data/speech/config')>('@/data/speech/config');
      return {
        ...actual,
        SPEECH_ENGINE_CONFIG: Object.freeze({ ...actual.SPEECH_ENGINE_CONFIG, ...engineOverrides }),
      };
    });
    const { createWhisperSpeechEngine } = jest.requireActual<
      typeof import('@/data/speech/whisper-speech-engine')
    >('@/data/speech/whisper-speech-engine');
    const { SPEECH_ENGINE_CONFIG } =
      jest.requireActual<typeof import('@/data/speech/config')>('@/data/speech/config');
    const { AUDIO_CHECK } =
      jest.requireActual<typeof import('@/domain/listening')>('@/domain/listening');
    const { proofClipOf, runVoiceProof, describeResult } = jest.requireActual<
      typeof import('@/features/screen-check/voice-proof-run')
    >('@/features/screen-check/voice-proof-run');
    const config = { ...SPEECH_ENGINE_CONFIG, ...engineOverrides };

    const index = createVerseIndex(loadUthmaniCorpus() ?? []);
    const imlaei = JSON.parse(fs.readFileSync('assets/data/verses/imlaei.json', 'utf8')) as Record<
      string,
      string[]
    >;
    const texts: HeldTexts = {
      text: ({ surah, verse }) => imlaei[String(surah)]?.[verse - 1],
      verseCount: (surah) => imlaei[String(surah)]?.length ?? 0,
    };
    const cache = `/tmp/proof-replay-${Date.now()}.jsonl`;
    const driver = createWhisperDriver(env.VOICE_PROOF_DRIVER!, env.VOICE_PROOF_MODEL!, cache);
    const threads = Number(env.VOICE_PROOF_THREADS ?? APP_DECODING.threads);
    const clips = fs
      .readdirSync(clipsDir!)
      .sort()
      .map((name) => proofClipOf(name, `${clipsDir}/${name}`))
      .filter((clip): clip is NonNullable<typeof clip> => clip !== null);
    const timings: {
      clip: string;
      readings: number[];
      checks: number[];
      checkAudioMs: number[];
      checkKeys: string[];
    }[] = [];
    // Warm the model once, as the app loads it before the first listening.
    await driver.transcribe(new Int16Array(16000), { ...APP_DECODING, threads });
    try {
      const results = await runVoiceProof({
        clips,
        loadIndex: async () => index,
        loadHeldTexts: async () => texts,
        now: Date.now,
        log: () => undefined,
        createEngine(clip, onReading, onHeldReading): SpeechEngine {
          const record = {
            clip: clip.name,
            readings: [] as number[],
            checks: [] as number[],
            checkAudioMs: [] as number[],
            checkKeys: [] as string[],
          };
          timings.push(record);
          return createWhisperSpeechEngine({
            capture: fileCapture(readWav(clip.path), config.chunkMs, config.sampleRate),
            mode: 'search',
            transcriber: {
              prepare: async () => undefined,
              async transcribe(samples) {
                const started = Date.now();
                const reading = await driver.transcribe(samples, { ...APP_DECODING, threads });
                const ms = Date.now() - started;
                record.readings.push(ms);
                onReading(ms);
                return reading.text;
              },
              async readHeld(samples, heldTexts, minLetters) {
                const started = Date.now();
                const answer = await driver.held(samples, heldTexts, {
                  ...AUDIO_CHECK.read,
                  minLetters,
                  threads,
                });
                const ms = Date.now() - started;
                record.checks.push(ms);
                record.checkAudioMs.push(Math.round((samples.length * 1000) / config.sampleRate));
                const textCodes = Array.from(heldTexts.join('\f'), (c) => c.charCodeAt(0));
                record.checkKeys.push(`${fingerprint(samples)}/${fingerprint(textCodes)}`);
                onHeldReading(ms);
                return answer.readings.map((r) => ({
                  text: r.text,
                  cost: r.cost,
                  letters: r.letters,
                  freeLetters: r.freeLetters,
                  abandoned: r.abandoned,
                }));
              },
            },
          });
        },
      });
      const lines = results.map(describeResult);
      lines.push(`proof-replay-timings ${JSON.stringify(timings)}`);
      fs.writeFileSync(out, `${lines.join('\n')}\n`);
    } finally {
      driver.close();
      if (fs.existsSync(cache)) fs.unlinkSync(cache);
    }
  }, 900_000);
});
