/**
 * How long the voice model stays in memory (docs/DECISIONS.md, D57). Whisper `base` holds about
 * 290 MB once loaded, with Metal (D52 measured it): kept for the whole session, it sat under the
 * living 3D garden, the friend's garden and the reader, and the iPhone 13 of the owner closed
 * three times in a few minutes. The model is now let go:
 *
 *  - **some time after the last listening** (`VOICE_MODEL_IDLE_MS`), and after a preload that no
 *    listening followed: a listening opened later loads it again (« Préparation… », about a second);
 *  - **at once on a memory warning** from iOS (`AppState` › `memoryWarning`), and **when the app
 *    goes to the background**, unless a listening is on: the microphone holds it.
 *
 * "A listening is on" is the microphone being open, as the speech engine tells the feedback's
 * suppression (`microphone`, src/data/speech/microphone-silence.ts): the listening screen and the
 * reader's follow mode, nothing else.
 */
import type { Suppression } from '@/data/feedback';

import type { EngineTimers } from './whisper-speech-engine';

/** After the last listening, or a preload no listening followed: then the model goes. */
export const VOICE_MODEL_IDLE_MS = 60_000;

/** The part of React Native's `AppState` the lifetime listens to. */
export interface LifetimeAppState {
  addEventListener(
    type: 'change' | 'memoryWarning',
    listener: (state?: string) => void,
  ): { remove(): void };
}

export interface VoiceModelLifetimeDeps {
  /** Frees the model, after the readings already asked for. */
  readonly release: () => Promise<void>;
  /** True while the model is loaded or loading. */
  readonly isLoaded: () => boolean;
  readonly suppression: Pick<Suppression, 'subscribe' | 'isSuppressed'>;
  readonly appState: LifetimeAppState;
  readonly timers: EngineTimers;
  /** Told in words when the model goes, for the journal of the session (D52). */
  readonly note?: (label: string) => void;
  readonly idleMs?: number;
}

export interface VoiceModelLifetime {
  /** The model was just loaded or used outside a listening (a preload): the idle clock starts. */
  touch(): void;
  /** Stops listening to the app (tests). */
  stop(): void;
}

export function createVoiceModelLifetime({
  release,
  isLoaded,
  suppression,
  appState,
  timers,
  note,
  idleMs = VOICE_MODEL_IDLE_MS,
}: VoiceModelLifetimeDeps): VoiceModelLifetime {
  let isListening = false;
  let idle: unknown = null;

  const cancelIdle = () => {
    if (idle !== null) timers.clearTimeout(idle);
    idle = null;
  };
  const letGo = (why: string) => {
    cancelIdle();
    if (isListening || !isLoaded()) return;
    note?.(`voice model: released (${why})`);
    void release();
  };
  const startIdle = () => {
    cancelIdle();
    if (isListening) return;
    idle = timers.setTimeout(() => {
      idle = null;
      letGo('unused');
    }, idleMs);
  };

  const unsubscribe = suppression.subscribe((reason, active) => {
    if (reason !== 'microphone') return;
    isListening = active;
    if (active) cancelIdle();
    else startIdle();
  });
  const memory = appState.addEventListener('memoryWarning', () => letGo('memory warning'));
  const change = appState.addEventListener('change', (state) => {
    if (state === 'background') letGo('background');
  });

  return {
    touch: startIdle,
    stop() {
      cancelIdle();
      unsubscribe();
      memory.remove();
      change.remove();
    },
  };
}
