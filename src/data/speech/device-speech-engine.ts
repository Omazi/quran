import { requireOptionalNativeModule } from 'expo';
import { AppState } from 'react-native';

import { appSuppression } from '@/data/feedback';
import { SpeechEngineError, type SpeechEngine } from '@/domain/listening';

import { SPEECH_ENGINE_CONFIG, type SpeechEngineMode } from './config';
import { voiceDiagnostics } from './diagnostics';
import { silenceWhileListening } from './microphone-silence';
import { createReadingSpeedRecorder } from './reading-speed';
import {
  createNativeAudioCapture,
  VOICE_CAPTURE_MODULE_NAME,
  type NativeVoiceCapture,
} from './native-audio-capture';
import { createVoiceModelLifetime, type VoiceModelLifetime } from './voice-model-lifetime';
import { createWhisperSpeechEngine, type Transcriber } from './whisper-speech-engine';
import { VOICE_MODEL } from './voice-model';
import { createWhisperTranscriber, type WhisperBinding } from './whisper-transcriber';

export interface DeviceSpeechEngineOptions {
  /** Finds the native microphone module, or null when the app was built without it. */
  readonly findNative?: () => NativeVoiceCapture | null;
  /** Loads whisper.rn. Called on the first start only, never at import time. */
  readonly loadWhisper?: () => WhisperBinding;
  /** The last word of a reading waits for a word after it (D79, the reader's follow). */
  readonly lastWordWaitsForMore?: boolean;
}

function findLinkedNative(): NativeVoiceCapture | null {
  return requireOptionalNativeModule<NativeVoiceCapture>(VOICE_CAPTURE_MODULE_NAME);
}

function loadWhisperRn(): WhisperBinding {
  // Loaded on first use: whisper.rn needs its native module, absent from tests and the web.
  // `whisper.rn/index`: the package's `exports` map has no entry for its bare name.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('whisper.rn/index') as WhisperBinding;
}

/** One Whisper context for the whole app: never two models in memory at once. */
let sharedTranscriber: Transcriber | null = null;
let lifetime: VoiceModelLifetime | null = null;
/**
 * The journal of the session (D52), set by the diagnostics: every native step of the voice goes
 * there (D64): the model loading, ready or failed (GPU on or off, flash attention), released and
 * freed; the microphone starting, started, first audio, ended, stopped; each reading noted.
 */
let journal: ((label: string) => void) | undefined;

/** Tells the speech layer where to note its native steps (the session journal, D52, D64). */
export function setVoiceModelJournal(note: (label: string) => void): void {
  journal = note;
}

/** One line in the journal; nothing before the diagnostics have started. */
const noteVoice = (label: string): void => journal?.(label);

/**
 * The speed of Whisper on this phone (D72): each reading of the shared context, summed up in the
 * diagnostics and, now and then, in the journal. Numbers only.
 */
const recordReadingTime = createReadingSpeedRecorder({
  record: voiceDiagnostics.record,
  note: noteVoice,
});

const GLOBAL_TIMERS = {
  setTimeout: (callback: () => void, ms: number) => setTimeout(callback, ms),
  clearTimeout: (handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

/**
 * The app's one Whisper context, made on first use: loaded only in front (never in the
 * background, where iOS refuses the GPU), let go when unused, on a memory warning and in the
 * background (voice-model-lifetime.ts, D57).
 */
function sharedWhisper(checkModel: () => Promise<void>): Transcriber {
  if (sharedTranscriber !== null) return sharedTranscriber;
  const transcriber = createWhisperTranscriber(loadWhisperRn, {
    checkModel,
    appState: AppState,
    note: noteVoice,
    onReadingTime: recordReadingTime,
  });
  sharedTranscriber = transcriber;
  lifetime = createVoiceModelLifetime({
    release: () => transcriber.release?.() ?? Promise.resolve(),
    isLoaded: () => transcriber.isLoaded?.() ?? false,
    suppression: appSuppression,
    appState: AppState as unknown as Parameters<typeof createVoiceModelLifetime>[0]['appState'],
    timers: GLOBAL_TIMERS,
    note: noteVoice,
  });
  return transcriber;
}

/** Forgets the shared context and its lifetime (tests only). */
export function forgetSharedWhisper(): void {
  lifetime?.stop();
  lifetime = null;
  sharedTranscriber = null;
}

/**
 * Asks the native module whether the model file is in the app, and records the answer and what
 * the module says of the microphone for the diagnostics. Null when the build is older than this
 * question (the check is then Whisper's own).
 */
export async function readNativeDiagnostics(
  native: NativeVoiceCapture,
): Promise<{ present: boolean; bytes: number | null } | null> {
  if (native.getDiagnostics === undefined) return null;
  const answer = await native.getDiagnostics(VOICE_MODEL.file);
  const present = answer.modelPresent === true;
  const bytes = typeof answer.modelBytes === 'number' ? answer.modelBytes : null;
  const modelFile = { present, bytes };
  voiceDiagnostics.record({ modelFile, native: answer });
  return modelFile;
}

/** Rejects with `model-missing` when the model file is absent from the app or of another size. */
export async function checkModelFile(native: NativeVoiceCapture): Promise<void> {
  const file = await readNativeDiagnostics(native).catch(() => null);
  if (file === null) return;
  if (!file.present) {
    throw new SpeechEngineError('model-missing', `${VOICE_MODEL.file} is not in the app`);
  }
  if (file.bytes !== null && file.bytes !== VOICE_MODEL.bytes) {
    throw new SpeechEngineError(
      'model-missing',
      `${VOICE_MODEL.file} has ${file.bytes} bytes, not ${VOICE_MODEL.bytes}`,
    );
  }
}

/** The native module of this build, for the diagnostics; null where there is none. */
export function findVoiceCapture(): NativeVoiceCapture | null {
  try {
    return findLinkedNative();
  } catch {
    return null;
  }
}

/**
 * The speech engine of this phone: the native microphone and Whisper (D42). Null where the app
 * was built without the native module (the web, Android for now, the tests): there is then no
 * real engine, and a published build shows no listening screen.
 */
export function createDeviceSpeechEngine(
  mode: SpeechEngineMode,
  {
    findNative = findLinkedNative,
    loadWhisper,
    lastWordWaitsForMore,
  }: DeviceSpeechEngineOptions = {},
): SpeechEngine | null {
  let native: NativeVoiceCapture | null = null;
  try {
    native = findNative();
  } catch {
    // A module that cannot even be looked up is a module that is not there.
  }
  if (native === null) return null;
  const linked = native;
  const checkModel = () => checkModelFile(linked);
  const transcriber =
    loadWhisper === undefined
      ? sharedWhisper(checkModel)
      : createWhisperTranscriber(loadWhisper, { checkModel, note: noteVoice });
  return silenceWhileListening(
    createWhisperSpeechEngine({
      capture: createNativeAudioCapture(native, AppState, noteVoice),
      transcriber,
      mode,
      record: voiceDiagnostics.record,
      lastWordWaitsForMore,
    }),
  );
}

/** How a preload ended: the model is ready, it failed (the journal says why), or no voice here. */
export type VoicePreload = 'ready' | 'failed' | 'unavailable';

/**
 * Loads the voice model ahead of time (D49): the first load reads ~45 MB and builds Whisper's
 * buffers, which a listening would otherwise wait for. Called when the person reaches a screen
 * from which they can listen; harmless when called again. Never rejects: it says how it ended
 * (D64), and a failure is otherwise forgotten (the next listening tries again, and never opens
 * the microphone on a model that did not load: it shows what broke).
 */
export function preloadVoiceModel({
  findNative = findLinkedNative,
  loadWhisper,
}: Pick<DeviceSpeechEngineOptions, 'findNative' | 'loadWhisper'> = {}): Promise<VoicePreload> {
  let native: NativeVoiceCapture | null = null;
  try {
    native = findNative();
  } catch {
    // Not there.
  }
  if (native === null) return Promise.resolve('unavailable');
  const linked = native;
  const checkModel = () => checkModelFile(linked);
  const transcriber =
    loadWhisper === undefined
      ? sharedWhisper(checkModel)
      : createWhisperTranscriber(loadWhisper, { checkModel, note: noteVoice });
  // A preload that no listening follows lets the model go after a while (D57).
  return transcriber.prepare().then(
    (): VoicePreload => {
      lifetime?.touch();
      return 'ready';
    },
    (): VoicePreload => 'failed',
  );
}

export interface FileSpeechEngineOptions extends DeviceSpeechEngineOptions {
  /** Told how long each reading by Whisper took, in milliseconds (the clock of the phone). */
  readonly onReading?: (ms: number, text: string) => void;
  /** Told how long each held reading (the audio check, D49) took, and of how many texts. */
  readonly onHeldReading?: (ms: number, texts: number) => void;
  readonly now?: () => number;
  /** What the engine listens for (D70: the follow proof plays recordings in `follow` mode). */
  readonly mode?: SpeechEngineMode;
}

/**
 * CHECK BUILD ONLY (the voice proof of `src/features/screen-check`, never called elsewhere): the
 * engine of the listening screen, with a recording of the app's `voice-proof` folder played
 * instead of the microphone (`startFile` of the native module: same converter, same chunks, real
 * time). Same Whisper context, same settings, same passes. Null without the native module or in a
 * build whose module cannot read a file.
 */
export function createFileSpeechEngine(
  path: string,
  {
    findNative = findLinkedNative,
    loadWhisper,
    onReading,
    onHeldReading,
    now = Date.now,
    mode = 'search',
  }: FileSpeechEngineOptions = {},
): SpeechEngine | null {
  let native: NativeVoiceCapture | null = null;
  try {
    native = findNative();
  } catch {
    // Not there.
  }
  if (native === null || native.startFile === undefined) return null;
  const linked = native;
  const readFile = native.startFile.bind(native);
  // The file needs no microphone: nothing is asked of the person.
  const fromFile: NativeVoiceCapture = {
    getPermission: async () => 'granted',
    requestPermission: async () => 'granted',
    start: (sampleRate, chunkMs) => readFile(path, sampleRate, chunkMs),
    stop: () => linked.stop(),
    addListener: ((event: 'onAudio', listener: (event: { pcm: string }) => void) =>
      linked.addListener(event, listener)) as NativeVoiceCapture['addListener'],
  };
  const checkModel = () => checkModelFile(linked);
  const whisper =
    loadWhisper === undefined
      ? sharedWhisper(checkModel)
      : createWhisperTranscriber(loadWhisper, { checkModel });
  const timed: { -readonly [K in keyof Transcriber]: Transcriber[K] } = {
    prepare: () => whisper.prepare(),
    async transcribe(samples) {
      const started = now();
      const text = await whisper.transcribe(samples);
      onReading?.(now() - started, text);
      return text;
    },
  };
  if (whisper.readHeld !== undefined) {
    const readHeld = whisper.readHeld.bind(whisper);
    timed.readHeld = async (samples, texts, minLetters) => {
      const started = now();
      const readings = await readHeld(samples, texts, minLetters);
      onHeldReading?.(now() - started, texts.length);
      return readings;
    };
  }
  return silenceWhileListening(
    createWhisperSpeechEngine({
      capture: createNativeAudioCapture(fromFile, undefined, noteVoice),
      transcriber: timed,
      mode,
      record: voiceDiagnostics.record,
    }),
  );
}

/**
 * CHECK BUILD ONLY (the yardstick of the voice proof, D63): the model loaded (not timed), then two
 * readings of 5 s of silence by the app's Whisper, with the app's settings; resolves with how long
 * the second took, in milliseconds (the first may still warm caches). The encoder reads 30 s
 * whatever the audio, so this is most of what any reading costs on this processor: the readings
 * of two runs of the check compare divided by it. Null without the native module.
 */
export async function timeVoiceReading({
  findNative = findLinkedNative,
  loadWhisper,
  now = Date.now,
}: DeviceSpeechEngineOptions & { readonly now?: () => number } = {}): Promise<number | null> {
  let native: NativeVoiceCapture | null = null;
  try {
    native = findNative();
  } catch {
    // Not there.
  }
  if (native === null) return null;
  const linked = native;
  const checkModel = () => checkModelFile(linked);
  const whisper =
    loadWhisper === undefined
      ? sharedWhisper(checkModel)
      : createWhisperTranscriber(loadWhisper, { checkModel, note: noteVoice });
  await whisper.prepare();
  const silence = new Int16Array(5 * SPEECH_ENGINE_CONFIG.sampleRate);
  let ms = 0;
  for (let i = 0; i < 2; i += 1) {
    const started = now();
    await whisper.transcribe(silence);
    ms = now() - started;
  }
  // As after a preload: the model goes after a while if no listening follows (D57).
  lifetime?.touch();
  return ms;
}
