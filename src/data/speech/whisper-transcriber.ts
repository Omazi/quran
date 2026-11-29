/**
 * Whisper on the phone, through whisper.rn (MIT; whisper.cpp inside, with Metal on iOS). The
 * model is the file bundled with the app (`voice-model.ts`). One context serves every listening:
 * loading the model takes a moment, transcribing with it does not.
 */
import { AUDIO_CHECK, SpeechEngineError, failureOf, type HeldReading } from '@/domain/listening';

import type { Transcriber } from './whisper-speech-engine';
import { VOICE_MODEL } from './voice-model';

interface WhisperContextLike {
  /** whisper.rn's id of the context (the native functions take it). */
  readonly id?: number;
  /** Whether whisper.rn opened the model on the GPU (Metal), and why not when it did not. */
  readonly gpu?: boolean;
  readonly reasonNoGPU?: string;
  transcribeData(
    data: ArrayBuffer,
    options: Record<string, unknown>,
  ): { promise: Promise<{ result: string; isAborted?: boolean }> };
  /** Frees the native context: the model, its caches and its Metal buffers (whisper.rn). */
  release?(): Promise<void>;
}

/** The part of whisper.rn this file needs. */
export interface WhisperBinding {
  initWhisper(options: {
    filePath: string;
    isBundleAsset: boolean;
    useGpu: boolean;
    useCoreMLIos: boolean;
    useFlashAttn: boolean;
  }): Promise<WhisperContextLike>;
}

/**
 * How whisper.rn opens the model on the phone (docs/DECISIONS.md, D64).
 *
 * - **GPU asked**, as whisper.rn does by default: Metal when the chip has it (A14 and later),
 *   the processor otherwise (the simulator). After a load that failed on the GPU, the next load
 *   of the session asks for the processor (`createWhisperTranscriber`).
 * - **No Core ML**: no Core ML encoder is shipped; Metal runs the GGML model directly.
 * - **No flash attention** (whisper.rn's default). D54 had turned it on, measured on the bench's
 *   processor only (smaller buffers, same readings); on the iPhone's GPU it runs other Metal
 *   kernels and pads the caches differently, and was never tried. Two TestFlights closed on the
 *   iPhone 13 at the opening of the listening (D57, D64): until a run on the phone shows it safe,
 *   it stays off. The price: about 60 MB more of buffers (D54's measure, 290.6 instead of 227.8).
 */
export const WHISPER_CONTEXT_OPTIONS = Object.freeze({
  isBundleAsset: true,
  useGpu: true,
  useCoreMLIos: false,
  useFlashAttn: false,
});

/**
 * Which readings of a model leave a line in the session journal (D52, D64): the first three, where
 * a fault of the GPU shows, then one in ten. The journal keeps the last 30 lines: a reading every
 * 1.2 s, all noted, would push out the screens that led there.
 */
export function isNotedReading(n: number): boolean {
  return n <= 3 || n % 10 === 0;
}

function secondsOf(samples: Int16Array): string {
  return (samples.length / 16000).toFixed(1);
}

/** What whisper.rn chose: `gpu on`, `gpu off: <its reason>`, or `gpu ?` (an older binding). */
function gpuOf(whisper: WhisperContextLike): string {
  if (whisper.gpu === undefined) return 'gpu ?';
  if (whisper.gpu) return 'gpu on';
  return whisper.reasonNoGPU ? `gpu off: ${whisper.reasonNoGPU}` : 'gpu off';
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * How Whisper decodes (docs/DECISIONS.md, D42 and D45): Arabic only, greedy, without the text of
 * the previous pass as a prompt (each pass reads the whole phrase again), and **without the
 * temperature fallback**. whisper.cpp's default re-reads a pass up to five times at higher
 * temperatures, five candidates each, when it doubts its first reading; on recitations it doubts
 * now and then (noise, telephone band, a word cut at the end of the audio) and such a reading took
 * up to 16 s instead of 1.3 s on the benchmark's computer, for the same passages found (612 clips,
 * tools/voice-bench; D45). The number of threads is whisper.rn's choice for the phone (2 on a 4-core
 * chip, else up to 4).
 */
export const WHISPER_OPTIONS = Object.freeze({
  language: 'ar',
  translate: false,
  temperature: 0,
  temperatureInc: 0,
  maxContext: 0,
});

/**
 * The native function added to whisper.rn by `patches/whisper.rn+0.7.4.patch` (D49): reads the
 * audio again held to each text (`native/quran-decoding`), resolves with the readings as JSON.
 * Installed with whisper.rn's own functions; absent from a build without the patch.
 */
type ReadHeldFunction = (
  contextId: number,
  texts: readonly string[],
  options: Record<string, number>,
  audio: ArrayBuffer,
) => Promise<string>;

/** The native function, when this build has it. */
export function findReadHeld(scope: object = globalThis): ReadHeldFunction | null {
  const found = (scope as { whisperReadHeld?: unknown }).whisperReadHeld;
  return typeof found === 'function' ? (found as ReadHeldFunction) : null;
}

/** Checks the JSON of the native side: one reading per text, with the expected fields. */
export function parseHeldReadings(json: string, expected: number): HeldReading[] {
  const parsed: unknown = JSON.parse(json);
  if (!Array.isArray(parsed) || parsed.length !== expected) {
    throw new Error(`Held readings: expected ${expected}, got ${String(json).slice(0, 80)}`);
  }
  return parsed.map((entry: unknown) => {
    const r = entry as Record<string, unknown>;
    if (
      typeof r.text !== 'string' ||
      typeof r.cost !== 'number' ||
      typeof r.letters !== 'number' ||
      typeof r.freeLetters !== 'number' ||
      typeof r.abandoned !== 'boolean'
    ) {
      throw new Error('Held readings: a reading is malformed');
    }
    return {
      text: r.text,
      cost: r.cost,
      letters: r.letters,
      freeLetters: r.freeLetters,
      abandoned: r.abandoned,
    };
  });
}

export interface WhisperTranscriberOptions {
  /**
   * Checks the model file is in the app before Whisper opens it; rejects with a
   * `SpeechEngineError` of `model-missing` when it is not (Whisper would only say "Failed to load
   * the model", the same words for a missing file and a broken one).
   */
  readonly checkModel?: () => Promise<void>;
  /** Finds the native held reading (tests replace it). */
  readonly findReadHeld?: () => ReadHeldFunction | null;
  /**
   * The app's state (React Native's `AppState`): the model is not loaded while the app is in the
   * background, where iOS refuses work on the GPU (D57); the load waits until it is active again.
   * Absent: loaded at once.
   */
  readonly appState?: AppStateLike;
  /**
   * Told each native step in words, for the journal of the session (D52, D64): the load (asked,
   * ready with GPU on or off, failed and why), the readings (start, end), the release. A native
   * crash then leaves the step it happened in as the last line.
   */
  readonly note?: (label: string) => void;
  /** The clock of the notes (tests). */
  readonly now?: () => number;
  /**
   * Told how long each reading of the voice took, in milliseconds: the native call alone, not the
   * wait behind another reading (D72, the speed of this phone for the diagnostics). Not told for a
   * reading that failed, nor for a held reading (the audio check reads differently).
   */
  readonly onReadingTime?: (ms: number) => void;
}

/** The part of React Native's `AppState` the transcriber reads. */
export interface AppStateLike {
  readonly currentState: string | null | undefined;
  addEventListener(type: 'change', listener: (state: string) => void): { remove(): void };
}

/** Resolves at once when the app is not in the background, else once it is active again. */
function untilInFront(appState: AppStateLike | undefined): Promise<void> {
  if (appState === undefined || appState.currentState !== 'background') return Promise.resolve();
  return new Promise((resolve) => {
    const subscription = appState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      subscription.remove();
      resolve();
    });
  });
}

/**
 * Whisper on the phone. One context, shared by every engine of the app: its readings run one
 * after the other (whisper.rn refuses a second reading on a context that is busy, "Context is
 * already transcribing", which a new listening could otherwise meet while the last reading of the
 * previous one ends).
 */
export function createWhisperTranscriber(
  loadBinding: () => WhisperBinding,
  {
    checkModel,
    findReadHeld: find = findReadHeld,
    appState,
    note = () => undefined,
    now = Date.now,
    onReadingTime = () => undefined,
  }: WhisperTranscriberOptions = {},
): Transcriber {
  let context: Promise<WhisperContextLike> | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  /** A load failed on the GPU in this session: the next ones ask for the processor (D64). */
  let gpuFailed = false;
  /** The readings of the model loaded now, counted from one for the journal. */
  let readings = 0;

  const say = (label: string) => {
    try {
      note(label);
    } catch {
      // The journal is a help, never a cause.
    }
  };

  function loaded(): Promise<WhisperContextLike> {
    if (context === null) {
      const useGpu = WHISPER_CONTEXT_OPTIONS.useGpu && !gpuFailed;
      const flash = WHISPER_CONTEXT_OPTIONS.useFlashAttn ? 'on' : 'off';
      let opened = false;
      const loading = untilInFront(appState)
        .then(() => {
          say(
            `voice model: loading (gpu ${useGpu ? 'asked' : 'off after a failure'}, flashAttn ${flash})`,
          );
          return checkModel?.();
        })
        .then(() => {
          opened = true;
          return loadBinding().initWhisper({
            filePath: VOICE_MODEL.file,
            ...WHISPER_CONTEXT_OPTIONS,
            useGpu,
          });
        })
        .then(
          (whisper) => {
            readings = 0;
            say(`voice model: ready (${gpuOf(whisper)}, flashAttn ${flash})`);
            return whisper;
          },
          (error: unknown) => {
            const known =
              failureOf(error) !== 'unknown'
                ? error
                : new SpeechEngineError('model-failed', messageOf(error));
            const failure = failureOf(known);
            say(`voice model: failed: ${failure}: ${messageOf(known)}`);
            // Whisper itself refused the model on the GPU: the next load tries the processor.
            if (opened && useGpu && failure === 'model-failed') gpuFailed = true;
            throw known;
          },
        );
      context = loading;
      loading.catch(() => {
        if (context === loading) context = null;
      });
    }
    return context;
  }

  /**
   * Runs one native call with its lines in the journal: `start` before, `<end> (N ms)` after, or
   * `<what> failed: <why>` (a failure is always noted). `isNoted` false: only a failure is.
   * `timed` is told how long a call that succeeded took.
   */
  async function noted<T>(
    what: string,
    start: string,
    isNoted: boolean,
    run: () => Promise<T>,
    timed: (ms: number) => void = () => undefined,
  ): Promise<T> {
    if (isNoted) say(`${what} start${start}`);
    const started = now();
    try {
      const value = await run();
      const ms = Math.max(0, Math.round(now() - started));
      if (isNoted) say(`${what} end (${ms} ms)`);
      try {
        timed(ms);
      } catch {
        // The speed of the phone is a help, never a cause.
      }
      return value;
    } catch (error) {
      say(`${what} failed: ${messageOf(error)}`);
      throw error;
    }
  }

  /** Runs `job` after the readings already asked for, whatever their outcome. */
  function inTurn<T>(job: () => Promise<T>): Promise<T> {
    const turn = queue.then(job);
    queue = turn.catch(() => undefined);
    return turn;
  }

  return {
    async prepare() {
      await loaded();
    },
    isLoaded: () => context !== null,
    release() {
      // In turn: the readings already asked for end on the context they started with; a reading
      // asked after this loads the model again.
      return inTurn(async () => {
        const current = context;
        if (current === null) return;
        context = null;
        const whisper = await current.catch(() => null);
        if (whisper?.release === undefined) return;
        await whisper.release();
        say('voice model: freed');
      }).catch(() => undefined);
    },
    readHeld(samples, texts, minLetters) {
      return inTurn(async () => {
        const whisper = await loaded();
        const read = find();
        if (read === null || typeof whisper.id !== 'number') return null;
        const data = samples.buffer.slice(
          samples.byteOffset,
          samples.byteOffset + samples.byteLength,
        ) as ArrayBuffer;
        const id = whisper.id;
        const json = await noted(
          'held reading:',
          ` (${texts.length} texts, ${secondsOf(samples)} s of audio)`,
          true,
          () => read(id, texts, { ...AUDIO_CHECK.read, minLetters }, data),
        );
        return parseHeldReadings(json, texts.length);
      });
    },
    transcribe(samples) {
      const reading = queue.then(async () => {
        const whisper = await loaded();
        const data = samples.buffer.slice(
          samples.byteOffset,
          samples.byteOffset + samples.byteLength,
        ) as ArrayBuffer;
        readings += 1;
        const { result } = await noted(
          `transcribe: chunk ${readings}`,
          ` (${secondsOf(samples)} s of audio)`,
          isNotedReading(readings),
          () => whisper.transcribeData(data, { ...WHISPER_OPTIONS }).promise,
          onReadingTime,
        );
        return result;
      });
      // The next reading waits for this one, whatever its outcome.
      queue = reading.catch(() => undefined);
      return reading;
    },
  };
}
