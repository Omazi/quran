import { useCallback, useEffect, useRef, useState } from 'react';

import type { SpeechEngine, Unsubscribe } from '@/domain/listening';

import { MEMORIZE_SCREEN_CONFIG } from './config';

export type SpokenStatus =
  'idle' | 'starting' | 'listening' | 'heard' | 'unavailable' | 'denied' | 'failed';

/** What `onDone` is told: the listening is over. */
export type SpokenOutcome = Exclude<SpokenStatus, 'idle' | 'starting' | 'listening'>;

/**
 * Listens for a short spoken answer (the continuation of a verse): opens the microphone when the
 * person taps, gathers the words until a short silence after the last one, then gives them. Where
 * there is no engine, or the microphone is refused, it says so: the screen offers the choices.
 *
 * Never a dead button (device report of 28 November 2026: the tap seemed to do nothing while the
 * phone loaded its voice model, then listened without a sign, for minutes, and a second tap was
 * ignored). So: `starting` while the microphone is asked and the model loads, `listening` once it
 * hears, `finish` to end it by hand with what was heard, and an end by itself when no word comes.
 */
export function useSpokenAnswer(
  createEngine: () => SpeechEngine | null,
  /** Told once the listening is over: what was heard, or why nothing could be. */
  onDone: (status: SpokenOutcome, heard: readonly string[]) => void,
) {
  const [status, setStatus] = useState<SpokenStatus>('idle');
  const [heard, setHeard] = useState<readonly string[]>([]);
  const engine = useRef<SpeechEngine | null>(null);
  const unsubscribe = useRef<Unsubscribe[]>([]);
  const silence = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heardSoFar = useRef<readonly string[]>([]);
  const latestOnDone = useRef(onDone);
  useEffect(() => {
    latestOnDone.current = onDone;
  });

  const close = useCallback((next: SpokenStatus) => {
    if (silence.current !== null) clearTimeout(silence.current);
    silence.current = null;
    for (const stop of unsubscribe.current) stop();
    unsubscribe.current = [];
    const open = engine.current;
    engine.current = null;
    if (open !== null) void open.stop();
    setStatus(next);
    if (next !== 'idle' && next !== 'starting' && next !== 'listening') {
      latestOnDone.current(next, heardSoFar.current);
    }
  }, []);

  /** Waits for the next word; gives what was heard when none comes in `ms`. */
  const waitForWords = useCallback(
    (ms: number) => {
      if (silence.current !== null) clearTimeout(silence.current);
      silence.current = setTimeout(() => close('heard'), ms);
    },
    [close],
  );

  const listen = useCallback(() => {
    if (engine.current !== null) return;
    const created = createEngine();
    if (created === null) {
      setStatus('unavailable');
      latestOnDone.current('unavailable', []);
      return;
    }
    engine.current = created;
    heardSoFar.current = [];
    setHeard([]);
    setStatus('starting');
    unsubscribe.current = [
      created.onWords((words) => {
        heardSoFar.current = [...heardSoFar.current, ...words];
        setHeard(heardSoFar.current);
        waitForWords(MEMORIZE_SCREEN_CONFIG.spokenAnswerSilenceMs);
      }),
      created.onEnd((reason) => {
        if (engine.current === created) close(reason === 'failed' ? 'failed' : 'heard');
      }),
    ];
    void (async () => {
      try {
        let permission = await created.getMicrophonePermission();
        if (permission === 'undetermined') permission = await created.requestMicrophonePermission();
        if (engine.current !== created) return;
        if (permission !== 'granted') {
          close('denied');
          return;
        }
        await created.start();
        if (engine.current !== created) return;
        setStatus('listening');
        if (heardSoFar.current.length === 0) {
          waitForWords(MEMORIZE_SCREEN_CONFIG.spokenAnswerFirstWordMs);
        }
      } catch {
        if (engine.current === created) close('failed');
      }
    })();
  }, [close, createEngine, waitForWords]);

  /** Ends the listening by hand: what was heard so far is judged. */
  const finish = useCallback(() => {
    if (engine.current !== null) close('heard');
  }, [close]);

  const reset = useCallback(() => {
    close('idle');
    heardSoFar.current = [];
    setHeard([]);
  }, [close]);

  useEffect(() => () => close('idle'), [close]);
  return { status, heard, listen, finish, reset };
}
