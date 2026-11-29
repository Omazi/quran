import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { isQuranWord } from '@/data/quran';
import { failureOf, type SpeechEngine, type Unsubscribe } from '@/domain/listening';
import {
  hearRecital,
  noteSilence,
  previewRecital,
  recitalSilence,
  startRecital,
  summarizeRecital,
  type RecitalCue,
  type RecitalState,
  type RecitalSummary,
} from '@/domain/memorize';

export type RecitalStatus =
  'idle' | 'starting' | 'listening' | 'done' | 'denied' | 'failed' | 'unavailable';

export interface Recital {
  readonly status: RecitalStatus;
  /**
   * What the screen shows: the recital, with the words the latest reading reaches shown ahead of
   * their confirmation (D70), never red, without a cue.
   */
  readonly state: RecitalState;
  /** The end, once the last word is reached (or the engine stopped after some words). */
  readonly summary: RecitalSummary | null;
  /** The level of the voice, for the bar, while listening. */
  readonly subscribeToLevel: ((listener: (level: number) => void) => Unsubscribe) | null;
  /** The latest words heard, faint in the bar. */
  readonly heardWords: readonly string[];
  readonly start: () => void;
  readonly stop: () => void;
  /** A new blank page, for "Réciter encore". */
  readonly reset: () => void;
}

export interface RecitalDependencies {
  /** The words of the surah, as the data writes them (Uthmani). */
  readonly words: readonly string[];
  /** A new engine for each recital; null where the phone has none. */
  readonly createEngine: () => SpeechEngine | null;
  /** Told what just happened, for the haptic (`mistake`) and the motion. */
  readonly onCue: (cue: RecitalCue) => void;
}

/** How often the silence is measured, for the hints. */
const SILENCE_TICK_MS = 250;
const HEARD_WORDS_KEPT = 4;
/** A word said in place of the right one is a word of the Quran; a made-up word is no evidence (D70). */
const RECITAL_OPTIONS = { isQuranWord };
const NO_WORDS: readonly string[] = [];

/**
 * A recital by heart (docs/design/le-prof): opens the microphone when the person taps
 * "Commencer" (the permission is asked then), feeds every word heard to the rules of
 * `src/domain/memorize` (`hearRecital`), measures the silence for the hints (`noteSilence`), and
 * stops at the last word, when the person taps stop, when the app leaves the foreground, or when
 * the engine ends. Nothing here touches the khatma or the garden (D8).
 */
export function useRecital({ words, createEngine, onCue }: RecitalDependencies): Recital {
  const [status, setStatus] = useState<RecitalStatus>('idle');
  const [state, setState] = useState<RecitalState>(() => startRecital(words));
  const [listening, setListening] = useState<SpeechEngine | null>(null);
  const [heardWords, setHeardWords] = useState<readonly string[]>([]);
  const [partialWords, setPartialWords] = useState<readonly string[]>(NO_WORDS);
  const engine = useRef<SpeechEngine | null>(null);
  const unsubscribe = useRef<Unsubscribe[]>([]);
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null);
  // Set again when the listening starts; 0 until then.
  const silence = useRef(recitalSilence(0));
  // The state of the rules lives here, written only by the transitions below: words can arrive
  // between a render and its effects, and syncing it from the rendered state would undo them.
  const current = useRef<RecitalState>(state);
  const latestOnCue = useRef(onCue);
  useEffect(() => {
    latestOnCue.current = onCue;
  });

  const close = useCallback((next: RecitalStatus) => {
    if (ticker.current !== null) clearInterval(ticker.current);
    ticker.current = null;
    for (const stopListening of unsubscribe.current) stopListening();
    unsubscribe.current = [];
    const open = engine.current;
    engine.current = null;
    if (open !== null) void open.stop();
    setListening(null);
    setPartialWords(NO_WORDS);
    setStatus(next);
  }, []);

  const apply = useCallback(
    (change: (current: RecitalState) => RecitalState) => {
      const before = current.current;
      const after = change(before);
      if (after === before) return;
      current.current = after;
      setState(after);
      if (after.cue !== 'none') latestOnCue.current(after.cue);
      if (after.next >= after.words.length) close('done');
    },
    [close],
  );

  const start = useCallback(() => {
    if (engine.current !== null) return;
    const created = createEngine();
    if (created === null) {
      setStatus('unavailable');
      return;
    }
    engine.current = created;
    setStatus('starting');
    unsubscribe.current = [
      created.onWords((heard) => {
        silence.current = silence.current.heard(Date.now());
        setHeardWords((kept) => [...kept, ...heard].slice(-HEARD_WORDS_KEPT));
        apply((current) => hearRecital(current, heard, RECITAL_OPTIONS));
      }),
      // The silence of the hints is the reader's, not the engine's (D68, D70): none while a voice
      // is heard (a long madd, a slow reader), counted from the moment it stops.
      created.onActivity?.((activity) => {
        if (engine.current !== created) return;
        silence.current = silence.current.voice(activity.voice, Date.now());
        setPartialWords(activity.partial);
      }) ?? (() => undefined),
      created.onEnd((reason) => {
        if (engine.current !== created) return;
        const reached = current.current.marks.some((mark) => mark !== 'hidden');
        close(reason === 'failed' ? 'failed' : reached ? 'done' : 'idle');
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
        setListening(created);
        setStatus('listening');
        silence.current = recitalSilence(Date.now());
        ticker.current = setInterval(() => {
          const silent = silence.current.silentMs(Date.now());
          apply((current) => noteSilence(current, silent));
        }, SILENCE_TICK_MS);
      } catch (error) {
        failureOf(error);
        if (engine.current === created) close('failed');
      }
    })();
  }, [apply, close, createEngine]);

  const stop = useCallback(() => {
    const reached = current.current.marks.some((mark) => mark !== 'hidden');
    close(reached ? 'done' : 'idle');
  }, [close]);

  const reset = useCallback(() => {
    close('idle');
    const blank = startRecital(words);
    current.current = blank;
    setState(blank);
    setHeardWords([]);
    setPartialWords(NO_WORDS);
  }, [close, words]);

  // The background ends the listening (a call is told by the engine itself).
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'background' && engine.current !== null) stop();
    });
    return () => subscription.remove();
  }, [stop]);

  // Leaving the screen closes the microphone.
  useEffect(() => () => close('idle'), [close]);

  const isActive = status === 'starting' || status === 'listening';
  const shown = useMemo(
    () =>
      isActive && partialWords.length > 0
        ? previewRecital(state, partialWords, RECITAL_OPTIONS)
        : state,
    [isActive, partialWords, state],
  );
  return {
    status,
    state: shown,
    summary: status === 'done' ? summarizeRecital(state) : null,
    subscribeToLevel: status === 'listening' ? (listening?.onLevel ?? null) : null,
    heardWords,
    start,
    stop,
    reset,
  };
}
