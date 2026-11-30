import type { SpeechActivity, SpeechEngine, Unsubscribe } from '@/domain/listening';

import { MEMORIZE_SCREEN_CONFIG } from './config';

/** Where a spoken answer is: the microphone opening, then listening (the outcomes are below). */
export type SpokenProgress = 'starting' | 'listening';

/** What the listening ended with: words heard, or why nothing could be. */
export type SpokenEnd = 'heard' | 'unavailable' | 'denied' | 'failed';

/** The clock of the listening: the global timers, replaced in the tests and the voice bench. */
export interface SpokenTimers {
  setTimeout(callback: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

const GLOBAL_TIMERS: SpokenTimers = {
  setTimeout: (callback, ms) => setTimeout(callback, ms),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

export interface SpokenAnswerOptions {
  readonly engine: SpeechEngine;
  /**
   * True when these words already make the answer right (D78). Right can only stay right as words
   * are added (`judgeSpokenContinuation` looks for the expected words in order), so the answer is
   * judged as soon as the final words make it right, without waiting for a silence.
   */
  readonly isComplete?: (heard: readonly string[]) => boolean;
  readonly timers?: SpokenTimers;
  /** Every word given as final so far, each time more come. */
  readonly onHeard?: (heard: readonly string[]) => void;
  readonly onProgress?: (progress: SpokenProgress) => void;
  /**
   * Told once: the listening is over, with every final word heard, at once (the verdict is shown
   * without waiting). `closed` settles once the microphone is closed: every sound and haptic is
   * muted until then (`silenceWhileListening`, the audio session's one owner of D64), so the
   * feedback of the verdict waits for it.
   */
  readonly onDone: (end: SpokenEnd, heard: readonly string[], closed: Promise<void>) => void;
}

export interface SpokenAnswerListening {
  /** Ends it by hand: what was heard so far is judged. */
  finish(): void;
  /** Ends it without a verdict (`onDone` is not called): the screen moved on. */
  cancel(): void;
}

const config = MEMORIZE_SCREEN_CONFIG;

/**
 * Listens for a short spoken answer (the continuation of a verse) and says when it is over
 * (D78, after the owner's TestFlight: « il prend du temps pour dire si c'est bon ou pas »):
 *
 * 1. The final words make the answer right: over at once (no silence to wait for).
 * 2. The voice has stopped and the words of the latest reading, not final yet, make it right:
 *    the engine is told to finish (`SpeechEngine.finish`: the microphone closes, what it holds is
 *    read, its last words are given as final), instead of waiting for its end-of-phrase pause.
 *    The verdict still comes from the final words alone: nothing is shown before them.
 * 3. Otherwise (a wrong or unsure answer): over after `spokenAnswerSilenceMs` of silence after
 *    the voice, once the engine has nothing left to read (no reading running, no word pending).
 *    The silence is counted from the voice, not from the last words given: the engine gives a
 *    phrase's last words only after its own pause and a reading.
 * 4. Nothing heard: over after `spokenAnswerFirstWordMs` with the microphone open, but never
 *    while a voice is heard or read.
 *
 * An engine that does not say what it is doing (no `onActivity`) is judged as before D78: over
 * `spokenAnswerSilenceMs` after the last words given (and at once when they make it right).
 */
export function listenForSpokenAnswer({
  engine,
  isComplete = () => false,
  timers = GLOBAL_TIMERS,
  onHeard = () => undefined,
  onProgress = () => undefined,
  onDone,
}: SpokenAnswerOptions): SpokenAnswerListening {
  const tellsActivity = engine.onActivity !== undefined;
  let open = true;
  let heard: readonly string[] = [];
  let activity: SpeechActivity = { voice: false, transcribing: false, partial: [] };
  let voiceHeard = false;
  /** The silence after the voice has lasted `spokenAnswerSilenceMs`. */
  let longSilence = false;
  /** `spokenAnswerFirstWordMs` passed with the microphone open. */
  let firstWordTimeUp = false;
  let finishing = false;
  let silenceTimer: unknown = null;
  let firstWordTimer: unknown = null;
  let unsubscribe: Unsubscribe[] = [];

  function clearTimer(handle: unknown): null {
    if (handle !== null) timers.clearTimeout(handle);
    return null;
  }

  function close(end: SpokenEnd | null): void {
    if (!open) return;
    open = false;
    silenceTimer = clearTimer(silenceTimer);
    firstWordTimer = clearTimer(firstWordTimer);
    for (const stop of unsubscribe) stop();
    unsubscribe = [];
    const closed = engine.stop().then(
      () => undefined,
      () => undefined,
    );
    if (end !== null) onDone(end, heard, closed);
  }

  /** The words heard so far with those of the latest reading, not final yet. */
  const withPending = () => [...heard, ...activity.partial];
  const engineIdle = () => !activity.transcribing && activity.partial.length === 0;

  /** Rules 2 to 4, each time something they look at changes. */
  function decide(): void {
    if (!open || !tellsActivity) return;
    if (activity.voice) return;
    if (!finishing && engine.finish !== undefined && isComplete(withPending())) {
      finishing = true;
      engine.finish();
      return;
    }
    if (!engineIdle()) return;
    // A voice was heard: its silence must have lasted. Words came from it: they are the answer;
    // none came (a cough, a word the engine could not read): the answer may still come, until the
    // first-word limit.
    const silenceLasted = !voiceHeard || longSilence;
    const answered = (voiceHeard && heard.length > 0) || firstWordTimeUp;
    if (silenceLasted && answered) close('heard');
  }

  function onWords(words: readonly string[]): void {
    if (!open) return;
    heard = [...heard, ...words];
    onHeard(heard);
    if (isComplete(heard)) {
      close('heard');
      return;
    }
    if (!tellsActivity) {
      silenceTimer = clearTimer(silenceTimer);
      silenceTimer = timers.setTimeout(() => close('heard'), config.spokenAnswerSilenceMs);
      return;
    }
    decide();
  }

  function onActivity(next: SpeechActivity): void {
    if (!open) return;
    const wasVoice = activity.voice;
    activity = next;
    if (next.voice) {
      voiceHeard = true;
      longSilence = false;
      silenceTimer = clearTimer(silenceTimer);
    } else if (wasVoice) {
      silenceTimer = timers.setTimeout(() => {
        silenceTimer = null;
        longSilence = true;
        decide();
      }, config.spokenAnswerSilenceMs);
    }
    decide();
  }

  unsubscribe = [
    engine.onWords(onWords),
    engine.onEnd((reason) => close(reason === 'failed' ? 'failed' : 'heard')),
  ];
  if (engine.onActivity !== undefined) unsubscribe.push(engine.onActivity(onActivity));
  onProgress('starting');

  void (async () => {
    try {
      let permission = await engine.getMicrophonePermission();
      if (permission === 'undetermined') permission = await engine.requestMicrophonePermission();
      if (!open) return;
      if (permission !== 'granted') {
        close('denied');
        return;
      }
      await engine.start();
      if (!open) return;
      onProgress('listening');
      if (heard.length > 0 && !tellsActivity) return;
      firstWordTimer = timers.setTimeout(() => {
        firstWordTimer = null;
        firstWordTimeUp = true;
        if (!tellsActivity) close('heard');
        else decide();
      }, config.spokenAnswerFirstWordMs);
    } catch {
      close('failed');
    }
  })();

  return {
    finish: () => close('heard'),
    cancel: () => close(null),
  };
}
