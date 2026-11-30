/**
 * The real speech engine (docs/DECISIONS.md, D5 and D42): the microphone, cut into phrases by
 * the loudness of the voice, transcribed on the phone by Whisper, and given to the app as final
 * words. It implements the domain's `SpeechEngine`; the microphone and Whisper are reached
 * through two small interfaces, so this file is plain TypeScript, tested without a phone.
 *
 * How a recitation becomes words:
 * - audio arrives in chunks of `chunkMs`; each gives a level, and counts as voice or not;
 * - a phrase opens with the first voice (plus a little audio before it) and closes after a
 *   pause, or when it grows too long for Whisper;
 * - while the phrase grows, it is transcribed again every `passEveryMs`; a word is given once
 *   two passes agree on it, the rest when the phrase closes (`transcript.ts`);
 * - silence is never transcribed: Whisper writes words over silence.
 * Passes run one at a time; audio that arrives during a pass waits for the next. When a reading
 * takes longer than `passEveryMs` (3.2 s on the iOS check's simulator), the next one starts as
 * soon as it ends, on the latest audio: readings never queue (D72). The same audio is never read
 * twice: a phrase that closes on the audio its last pass read keeps that reading's words.
 *
 * What the person sees of it, so they always know the phone hears them: the level (from the
 * native module, about 25 times a second, or from each chunk), and the activity (a voice heard,
 * a reading in progress, the words of that reading not final yet).
 *
 * Nothing may hang without saying so. The limits of a listening are counted on the audio received,
 * and also on the clock: no sound at all after the microphone opened, a model that does not load,
 * a reading that does not answer, each ends the listening with what broke (`SpeechFailure`).
 */
import {
  SpeechEngineError,
  failureOf,
  minLettersFor,
  type HeldReading,
  type MicrophonePermission,
  type SpeechActivity,
  type SpeechEndReason,
  type SpeechEngine,
  type SpeechFailure,
  type Unsubscribe,
} from '@/domain/listening';

import { chunkLoudness, createVoiceActivity, type VoiceActivity } from './audio-level';
import { SPEECH_ENGINE_CONFIG, type SpeechEngineMode } from './config';
import type { VoiceDiagnosticsUpdate } from './diagnostics';
import { createTranscriptStabilizer, whisperWords, type TranscriptStabilizer } from './transcript';

export interface AudioListeners {
  /** 16 kHz mono 16-bit samples, `chunkMs` long, in the order they were recorded. */
  onAudio(samples: Int16Array): void;
  /**
   * The level of the microphone from 0 to 1, measured by the native side more often than the
   * chunks arrive. Optional: without it, the level of each chunk is given.
   */
  onLevel?(level: number): void;
  /** The system took the microphone away, or the capture broke (`message` says how). */
  onEnd(reason: SpeechEndReason, message?: string): void;
}

/** The microphone (`native-audio-capture.ts` on the phone). */
export interface AudioCapture {
  getPermission(): Promise<MicrophonePermission>;
  requestPermission(): Promise<MicrophonePermission>;
  start(listeners: AudioListeners): Promise<void>;
  /** Harmless when not recording. */
  stop(): Promise<void>;
}

/** Whisper (`whisper-transcriber.ts` on the phone). */
export interface Transcriber {
  /** Loads the model; quick once it is loaded. Rejects with a `SpeechEngineError` when it can. */
  prepare(): Promise<void>;
  /** The text Whisper reads in 16 kHz mono 16-bit samples. */
  transcribe(samples: Int16Array): Promise<string>;
  /**
   * Reads the samples again, once per text, held to it (D49). Null when this build cannot (the
   * native function is missing). Optional.
   */
  readHeld?(
    samples: Int16Array,
    texts: readonly string[],
    minLetters: number,
  ): Promise<HeldReading[] | null>;
  /**
   * Frees the model (D57), after the readings already asked for; the next reading or `prepare`
   * loads it again. Optional.
   */
  release?(): Promise<void>;
  /** True while the model is loaded or loading. Optional. */
  isLoaded?(): boolean;
}

/** The clock of the engine: the global timers, replaced in tests. */
export interface EngineTimers {
  setTimeout(callback: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

const GLOBAL_TIMERS: EngineTimers = {
  setTimeout: (callback, ms) => setTimeout(callback, ms),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

export interface WhisperSpeechEngineOptions {
  readonly capture: AudioCapture;
  readonly transcriber: Transcriber;
  /** What the engine listens for; it decides when the engine ends by itself. Default `search`. */
  readonly mode?: SpeechEngineMode;
  /** Where the engine writes what it saw, for the diagnostics of the settings. */
  readonly record?: (update: VoiceDiagnosticsUpdate) => void;
  readonly timers?: EngineTimers;
  /**
   * The last word of a reading is final only once a newer reading heard a word after it, or its
   * phrase closed (D79: the reader's follow, where a held vowel read twice the same lit the next
   * verse). Default false.
   */
  readonly lastWordWaitsForMore?: boolean;
}

type Action = 'pass' | 'close' | 'finish';

/**
 * A start that `stop`, or a newer `start`, made give up before the microphone was open (D87). Never a silent success:
 * a caller that still waits would otherwise say « J'écoute » with no microphone. A caller that
 * stopped it on purpose is no longer waiting and ignores it.
 */
function stoppedWhileStarting(): SpeechEngineError {
  return new SpeechEngineError(
    'unknown',
    'The listening was stopped while it was starting (or a newer start took its place)',
  );
}

const config = SPEECH_ENGINE_CONFIG;
const msOf = (samples: number) => (samples * 1000) / config.sampleRate;

const NO_ACTIVITY: SpeechActivity = Object.freeze({
  voice: false,
  transcribing: false,
  partial: Object.freeze([]) as readonly string[],
});

function concat(chunks: readonly Int16Array[], length: number): Int16Array {
  const all = new Int16Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    const part = chunk.subarray(0, Math.min(chunk.length, length - offset));
    all.set(part, offset);
    offset += part.length;
    if (offset >= length) break;
  }
  return all;
}

function sameWords(first: readonly string[], second: readonly string[]): boolean {
  return first.length === second.length && first.every((word, index) => word === second[index]);
}

function sameSamples(first: Int16Array, second: Int16Array): boolean {
  if (first === second) return true;
  if (first.length !== second.length) return false;
  for (let i = 0; i < first.length; i += 1) if (first[i] !== second[i]) return false;
  return true;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** `promise`, or a `SpeechEngineError` of `failure` if it takes longer than `ms`. */
function withinTime<T>(
  promise: Promise<T>,
  ms: number,
  failure: SpeechFailure,
  what: string,
  timers: EngineTimers,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const handle = timers.setTimeout(
      () => reject(new SpeechEngineError(failure, `${what} took longer than ${ms} ms`)),
      ms,
    );
    promise.then(
      (value) => {
        timers.clearTimeout(handle);
        resolve(value);
      },
      (error: unknown) => {
        timers.clearTimeout(handle);
        reject(error);
      },
    );
  });
}

export function createWhisperSpeechEngine({
  capture,
  transcriber,
  mode = 'search',
  record = () => undefined,
  timers = GLOBAL_TIMERS,
  lastWordWaitsForMore = false,
}: WhisperSpeechEngineOptions): SpeechEngine {
  const limits = config[mode];
  /** How often the open phrase is read again: sooner when following a recitation (D70). */
  const passEveryMs = 'passEveryMs' in limits ? limits.passEveryMs : config.passEveryMs;
  const newStabilizer = () => createTranscriptStabilizer({ lastWordWaitsForMore });
  const levelListeners = new Set<(level: number) => void>();
  const wordListeners = new Set<(words: readonly string[]) => void>();
  const endListeners = new Set<(reason: SpeechEndReason, failure?: SpeechFailure) => void>();
  const activityListeners = new Set<(activity: SpeechActivity) => void>();

  /** Each listening has its number: what an earlier one finishes late is dropped. */
  let session = 0;
  /**
   * Each call to `start` or `stop` has its number. A `start` waits (the permission, the model, up
   * to a minute; the microphone itself): if a `stop` came meanwhile, the number moved, and the
   * `start` gives up without opening the microphone, or closes it again if it already opened
   * (audit of 27 November 2026, I2: the screen closed during the model load, and the microphone
   * opened after it).
   */
  let requests = 0;
  let listening = false;
  let busy = false;

  // The state of one listening, reset by `start`.
  let activity: VoiceActivity = createVoiceActivity();
  let stabilizer: TranscriptStabilizer = newStabilizer();
  let totalMs = 0;
  let voiceHeard = false;
  let silenceMs = 0;
  /** The clock said the listening is over, whatever the audio counted. */
  let deadlinePassed = false;
  /** Told to finish (D72): the microphone is closed, what was heard is still read. */
  let finishing = false;
  /** The native side gives the level itself: the chunks' own level is then not given. */
  let levelFromCapture = false;
  let audioReceived = false;
  let shown: SpeechActivity = NO_ACTIVITY;
  let watchdogs: unknown[] = [];
  /** Audio before the phrase opens, at most `preRollMs`. */
  let preRoll: Int16Array[] = [];
  /** The open phrase: its chunks, and how many of its samples end with the last voice. */
  let phrase: Int16Array[] = [];
  let phraseSamples = 0;
  let phraseVoiceMs = 0;
  let samplesUpToLastVoice = 0;
  let samplesAtLastPass = 0;

  function reset(): void {
    activity = createVoiceActivity();
    stabilizer = newStabilizer();
    totalMs = 0;
    voiceHeard = false;
    silenceMs = 0;
    deadlinePassed = false;
    finishing = false;
    levelFromCapture = false;
    audioReceived = false;
    shown = NO_ACTIVITY;
    preRoll = [];
    clearPhrase();
    closedReads = [];
    openRead = null;
    lastHeld = null;
  }

  function clearPhrase(): void {
    phrase = [];
    phraseSamples = 0;
    phraseVoiceMs = 0;
    samplesUpToLastVoice = 0;
    samplesAtLastPass = 0;
  }

  function clearWatchdogs(): void {
    for (const handle of watchdogs) timers.clearTimeout(handle);
    watchdogs = [];
  }

  function listen<Listener>(listeners: Set<Listener>, listener: Listener): Unsubscribe {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  function giveWords(words: readonly string[]): void {
    if (words.length === 0) return;
    for (const listener of [...wordListeners]) listener(words);
  }

  function giveLevel(level: number): void {
    for (const listener of [...levelListeners]) listener(level);
  }

  /** Tells the activity listeners, only when something they show changed. */
  function show(change: Partial<SpeechActivity>): void {
    const next: SpeechActivity = { ...shown, ...change };
    if (
      next.voice === shown.voice &&
      next.transcribing === shown.transcribing &&
      sameWords(next.partial, shown.partial)
    ) {
      return;
    }
    shown = next;
    for (const listener of [...activityListeners]) listener(next);
  }

  /** Ends this listening: the microphone is closed, then the listeners are told why. */
  async function end(reason: SpeechEndReason, failure?: SpeechFailure): Promise<void> {
    if (!listening) return;
    listening = false;
    session += 1;
    clearWatchdogs();
    await capture.stop().catch(() => undefined);
    show(NO_ACTIVITY);
    for (const listener of [...endListeners]) listener(reason, failure);
  }

  function fail(failure: SpeechFailure, message: string): Promise<void> {
    record({ lastError: { failure, message } });
    return end('failed', failure);
  }

  function onAudio(samples: Int16Array, current: number): void {
    if (!listening || current !== session || finishing) return;
    audioReceived = true;
    const { level, db } = chunkLoudness(samples);
    if (!levelFromCapture) {
      giveLevel(level);
      record({ lastLevel: { level, db } });
    }
    record({ audioChunks: 1 });
    const isVoice = activity.isSpeech(samples);
    const ms = msOf(samples.length);
    totalMs += ms;
    if (isVoice) {
      voiceHeard = true;
      silenceMs = 0;
    } else {
      silenceMs += ms;
    }
    // A voice stays "heard" through the short gaps between syllables.
    show({ voice: isVoice || (voiceHeard && silenceMs < config.voiceHoldMs) });

    if (phrase.length === 0 && isVoice) {
      phrase = preRoll;
      phraseSamples = preRoll.reduce((sum, chunk) => sum + chunk.length, 0);
      preRoll = [];
    }
    if (phrase.length > 0) {
      phrase.push(samples);
      phraseSamples += samples.length;
      if (isVoice) {
        phraseVoiceMs += ms;
        samplesUpToLastVoice = phraseSamples;
      }
    } else {
      preRoll.push(samples);
      while (preRoll.length > 0 && msOf(preRoll.length * samples.length) > config.preRollMs) {
        preRoll.shift();
      }
    }
    void pump();
  }

  function onNativeLevel(level: number, current: number): void {
    if (!listening || current !== session) return;
    levelFromCapture = true;
    giveLevel(level);
    record({ lastLevel: { level, db: null } });
  }

  function nextAction(): Action | null {
    if (
      deadlinePassed ||
      totalMs >= limits.maxListenMs ||
      (voiceHeard && silenceMs >= limits.endAfterSilenceMs) ||
      (!voiceHeard && totalMs >= limits.endWithoutVoiceMs)
    ) {
      return 'finish';
    }
    if (phrase.length === 0) return null;
    if (silenceMs >= config.phraseEndSilenceMs || msOf(phraseSamples) >= config.maxPhraseMs) {
      return 'close';
    }
    if (
      phraseVoiceMs >= config.minSpeechToTranscribeMs &&
      msOf(phraseSamples - samplesAtLastPass) >= passEveryMs
    ) {
      return 'pass';
    }
    return null;
  }

  /** The phrase's audio for Whisper: up to its last voice, plus a short tail of silence. */
  function phraseAudio(): Int16Array {
    const tail = (config.tailSilenceMs * config.sampleRate) / 1000;
    return concat(phrase, Math.min(phraseSamples, samplesUpToLastVoice + tail));
  }

  /**
   * For the audio check (D49, D54): the audio of each phrase closed in this listening and what
   * Whisper read in it, and the latest reading of the phrase still open.
   */
  let closedReads: { audio: Int16Array; text: string }[] = [];
  let openRead: { audio: Int16Array; text: string } | null = null;
  /**
   * The latest held reading of this listening (D63). The last check of a listening often asks
   * again for the passages the check before it just read, on the same audio (no new phrase came):
   * those readings are given again instead of a second native reading, which costs as much as the
   * first (1 to 9 s on a computer's processor) and holds up the readings queued behind it.
   */
  let lastHeld: {
    session: number;
    audio: Int16Array;
    texts: readonly string[];
    minLetters: number;
    readings: HeldReading[];
  } | null = null;

  /** The latest phrases that fit in `maxCheckMs`, as one audio and one text, or null. */
  function readsToCheck(): { audio: Int16Array; text: string } | null {
    const reads = openRead === null ? closedReads : [...closedReads, openRead];
    const maxSamples = (config.maxCheckMs * config.sampleRate) / 1000;
    const kept: { audio: Int16Array; text: string }[] = [];
    let samples = 0;
    for (let i = reads.length - 1; i >= 0; i -= 1) {
      const read = reads[i]!;
      if (kept.length > 0 && samples + read.audio.length > maxSamples) break;
      kept.unshift(read);
      samples += read.audio.length;
    }
    if (kept.length === 0) return null;
    if (kept.length === 1) return kept[0]!;
    return {
      audio: concat(
        kept.map((read) => read.audio),
        samples,
      ),
      text: kept.map((read) => read.text.trim()).join(' '),
    };
  }

  async function transcribeWords(audio: Int16Array): Promise<string[]> {
    show({ transcribing: true });
    const text = await withinTime(
      transcriber.transcribe(audio),
      config.transcribeTimeoutMs,
      'transcription-failed',
      'A reading of the voice',
      timers,
    );
    record({ lastTranscript: text });
    openRead = { audio, text };
    return whisperWords(text);
  }

  async function pass(current: number): Promise<void> {
    samplesAtLastPass = phraseSamples;
    const words = await transcribeWords(phraseAudio());
    if (current !== session) return;
    giveWords(stabilizer.update(words));
    show({ transcribing: false, partial: stabilizer.unconfirmed() });
  }

  /**
   * The words of the phrase as it closes. When its last pass read this very audio (a pass that
   * started during the pause, once the voice and its tail of silence were all there), its reading
   * is kept: Whisper decodes greedily, without the temperature fallback (`whisper-transcriber.ts`),
   * so a second reading would write the same text, one reading later (D72).
   */
  async function closingWords(audio: Int16Array): Promise<string[]> {
    const last = openRead;
    if (last !== null && sameSamples(last.audio, audio)) return whisperWords(last.text);
    return transcribeWords(audio);
  }

  /** Closes the phrase: new audio starts the next one while this one is transcribed. */
  async function closePhrase(current: number): Promise<void> {
    const hasVoice = phraseVoiceMs >= config.minSpeechToTranscribeMs;
    const audio = phraseAudio();
    clearPhrase();
    const words = hasVoice ? await closingWords(audio) : [];
    if (current !== session) return;
    if (hasVoice && openRead !== null) closedReads.push(openRead);
    openRead = null;
    giveWords(stabilizer.close(words));
    show({ transcribing: false, partial: [] });
  }

  async function pump(): Promise<void> {
    if (busy || !listening) return;
    const action = nextAction();
    if (action === null) return;
    const current = session;
    busy = true;
    try {
      if (action === 'pass') await pass(current);
      else if (action === 'close') await closePhrase(current);
      else {
        if (phrase.length > 0) await closePhrase(current);
        if (current === session) await end('finished');
      }
    } catch (error) {
      if (current === session) {
        const failure = failureOf(error);
        await fail(failure === 'unknown' ? 'transcription-failed' : failure, messageOf(error));
      }
    } finally {
      // Only the listening that set it may clear it: a new one may already be at work.
      if (current === session || !listening) busy = false;
    }
    if (current === session) void pump();
  }

  /** The clock's limits of one listening, once the microphone is open. */
  function watch(current: number): void {
    clearWatchdogs();
    watchdogs.push(
      timers.setTimeout(() => {
        if (current !== session || audioReceived) return;
        void fail('no-audio', `No sound from the microphone after ${config.noAudioMs} ms`);
      }, config.noAudioMs),
    );
    if (Number.isFinite(limits.maxListenMs)) {
      watchdogs.push(
        timers.setTimeout(() => {
          if (current !== session) return;
          deadlinePassed = true;
          void pump();
        }, limits.maxListenMs + config.clockSlackMs),
      );
    }
  }

  return {
    getMicrophonePermission: () => capture.getPermission(),
    requestMicrophonePermission: () => capture.requestPermission(),
    async start() {
      if (listening) await this.stop();
      requests += 1;
      const request = requests;
      const cancelled = () => request !== requests;
      const permission = await capture.getPermission();
      if (cancelled()) throw stoppedWhileStarting();
      record({ permission });
      if (permission !== 'granted') {
        throw new Error('Speech engine: the microphone is not granted');
      }
      try {
        await withinTime(
          transcriber.prepare(),
          config.prepareTimeoutMs,
          'model-failed',
          'Loading the voice model',
          timers,
        );
        record({ whisperLoaded: true });
      } catch (error) {
        const failure = failureOf(error);
        const known = new SpeechEngineError(
          failure === 'unknown' ? 'model-failed' : failure,
          messageOf(error),
        );
        record({
          whisperLoaded: false,
          lastError: { failure: known.failure, message: known.message },
        });
        throw known;
      }
      if (cancelled()) throw stoppedWhileStarting();
      session += 1;
      const current = session;
      reset();
      busy = false;
      listening = true;
      try {
        await capture.start({
          onAudio: (samples) => onAudio(samples, current),
          onLevel: (level) => onNativeLevel(level, current),
          onEnd: (reason, message) => {
            if (current !== session) return;
            if (reason === 'failed') {
              void fail('microphone-unavailable', message ?? 'The microphone stopped');
            } else {
              void end(reason);
            }
          },
        });
      } catch (error) {
        if (cancelled()) throw stoppedWhileStarting();
        listening = false;
        session += 1;
        const failure = failureOf(error);
        const known = new SpeechEngineError(
          failure === 'unknown' ? 'microphone-unavailable' : failure,
          messageOf(error),
        );
        record({ lastError: { failure: known.failure, message: known.message } });
        throw known;
      }
      if (cancelled()) {
        // Stopped while the microphone was opening: it opened anyway, so it is closed again, unless
        // a newer listening already holds it.
        if (!listening) await capture.stop().catch(() => undefined);
        throw stoppedWhileStarting();
      }
      if (current === session) watch(current);
    },
    async stop() {
      // Counts even before the microphone is open: a `start` still waiting gives up.
      requests += 1;
      if (!listening) return;
      listening = false;
      session += 1;
      clearWatchdogs();
      shown = NO_ACTIVITY;
      await capture.stop();
    },
    finish() {
      // The same way out as the time limit: the open phrase is read, then the end (D55). The
      // microphone closes at once (D72): what is said after this is not heard, while what was
      // heard before is still read, however long a reading takes.
      if (!listening) return;
      deadlinePassed = true;
      finishing = true;
      void capture.stop().catch(() => undefined);
      void pump();
    },
    onLevel: (listener) => listen(levelListeners, listener),
    onWords: (listener) => listen(wordListeners, listener),
    onEnd: (listener) => listen(endListeners, listener),
    onActivity: (listener) => listen(activityListeners, listener),
    async checkHeard(texts, sameAudioAs) {
      const read =
        sameAudioAs?.audio instanceof Int16Array
          ? { audio: sameAudioAs.audio, text: sameAudioAs.freeText }
          : readsToCheck();
      if (read === null || transcriber.readHeld === undefined || texts.length === 0) return null;
      const minLetters = minLettersFor(read.text);
      const current = session;
      const last = lastHeld;
      if (
        last !== null &&
        last.session === current &&
        last.minLetters === minLetters &&
        sameWords(last.texts, texts) &&
        sameSamples(last.audio, read.audio)
      ) {
        // The same audio held to the same texts gives the same readings (D63).
        return { readings: last.readings, freeText: read.text, audio: read.audio };
      }
      const readings = await withinTime(
        transcriber.readHeld(read.audio, texts, minLetters),
        config.transcribeTimeoutMs,
        'transcription-failed',
        'Reading the voice again',
        timers,
      );
      if (readings === null) return null;
      lastHeld = { session: current, audio: read.audio, texts: [...texts], minLetters, readings };
      return { readings, freeText: read.text, audio: read.audio };
    },
  };
}
