import { useCallback, useEffect, useRef, useState } from 'react';

import type { SpeechEngine } from '@/domain/listening';

import { listenForSpokenAnswer, type SpokenAnswerListening } from './spoken-answer-listening';

export type SpokenStatus =
  'idle' | 'starting' | 'listening' | 'heard' | 'unavailable' | 'denied' | 'failed';

/** What `onDone` is told: the listening is over. */
export type SpokenOutcome = Exclude<SpokenStatus, 'idle' | 'starting' | 'listening'>;

/**
 * Listens for a short spoken answer (the continuation of a verse): opens the microphone when the
 * person taps, gathers the words, then gives them as soon as they make the answer right, or after
 * a short silence (`listenForSpokenAnswer`, D78). Where there is no engine, or the microphone is
 * refused, it says so: the screen offers the choices.
 *
 * Never a dead button (device report of 28 November 2026: the tap seemed to do nothing while the
 * phone loaded its voice model, then listened without a sign, for minutes, and a second tap was
 * ignored). So: `starting` while the microphone is asked and the model loads, `listening` once it
 * hears, `finish` to end it by hand with what was heard, and an end by itself when no word comes.
 */
export function useSpokenAnswer(
  createEngine: () => SpeechEngine | null,
  /**
   * Told once the listening is over: what was heard, or why nothing could be; `closed` settles
   * once the microphone is closed (feedback is muted until then, D64).
   */
  onDone: (status: SpokenOutcome, heard: readonly string[], closed: Promise<void>) => void,
  /** True when the words heard already make the answer right: it is then judged at once. */
  isComplete?: (heard: readonly string[]) => boolean,
) {
  const [status, setStatus] = useState<SpokenStatus>('idle');
  const [heard, setHeard] = useState<readonly string[]>([]);
  const listening = useRef<SpokenAnswerListening | null>(null);
  const latest = useRef({ onDone, isComplete });
  useEffect(() => {
    latest.current = { onDone, isComplete };
  });

  const listen = useCallback(() => {
    if (listening.current !== null) return;
    const engine = createEngine();
    if (engine === null) {
      setStatus('unavailable');
      latest.current.onDone('unavailable', [], Promise.resolve());
      return;
    }
    setHeard([]);
    let self: SpokenAnswerListening | null = null;
    self = listenForSpokenAnswer({
      engine,
      isComplete: (words) => latest.current.isComplete?.(words) ?? false,
      onHeard: setHeard,
      onProgress: setStatus,
      onDone: (end, words, closed) => {
        if (listening.current === self) listening.current = null;
        setStatus(end);
        latest.current.onDone(end, words, closed);
      },
    });
    listening.current = self;
  }, [createEngine]);

  /** Ends the listening by hand: what was heard so far is judged. */
  const finish = useCallback(() => {
    listening.current?.finish();
  }, []);

  const reset = useCallback(() => {
    const current = listening.current;
    listening.current = null;
    current?.cancel();
    setStatus('idle');
    setHeard([]);
  }, []);

  useEffect(
    () => () => {
      listening.current?.cancel();
      listening.current = null;
    },
    [],
  );
  return { status, heard, listen, finish, reset };
}
