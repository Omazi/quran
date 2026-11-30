import { useCallback, useEffect, useReducer, useRef } from 'react';

import {
  AUDIO_CHECK,
  INITIAL_LISTENING_STATE,
  SpeechEngineError,
  failureOf,
  hesitates,
  searchHeardWords,
  searchWithPartialWords,
  transition,
  type ListeningEvent,
  type ListeningState,
  type SpeechEndReason,
  type SpeechEngine,
  type SpeechFailure,
} from '@/domain/listening';
import type { SearchResult, VerseIndex } from '@/domain/recognition';
import { playFeedback } from '@/features/feedback';

import { KEEP_RECITING, START_WATCH } from './config';
import { checkHeardWords, type HeldTexts } from './held-check';

export interface ListeningDependencies {
  readonly engine: SpeechEngine;
  /** The passage search over the whole Quran (`loadQuranVerseIndex` in the app). */
  readonly loadVerseIndex: () => Promise<VerseIndex>;
  /**
   * Whether the microphone opens as the screen appears. False when the screen was opened by a
   * link: it then waits for the person to press the button (`listenAgain` starts it).
   */
  readonly autoStart: boolean;
  /**
   * Imla'i verse texts for the audio check (D49, `held-check.ts`): when the words do not name a
   * passage, the ranked passages are read again from the audio. Without it, or with an engine
   * that cannot (`checkHeard`), the screen goes by the words alone.
   */
  readonly loadHeldTexts?: () => Promise<HeldTexts>;
  /**
   * Told each step of a start in words, for the session journal (D87): how it started, the
   * permission, the engine's start and its result, the first level of the voice, the stop.
   */
  readonly note?: (label: string) => void;
}

export interface Listening {
  readonly state: ListeningState;
  /**
   * The words heard so far in this listening, the final ones then those not final yet, as the
   * engine wrote them: shown faintly while it listens, so the person sees the voice arrive.
   */
  readonly heardWords: readonly string[];
  /**
   * The recognition hesitates and the screen keeps listening (D55): it asks the person to keep
   * reciting. Once true it stays so until this listening ends, so the line never flickers.
   */
  readonly keepReciting: boolean;
  /** Listens again from nothing: after a result, a refusal or a failure. */
  readonly listenAgain: () => void;
  /** The person pressed "Stop". */
  readonly stop: () => void;
}

const EMPTY_WORDS: readonly string[] = [];

/** The domain's state, and the words heard in this listening, to show them. */
interface ScreenState {
  readonly listening: ListeningState;
  readonly words: readonly string[];
  /** The recognition has hesitated in this listening (`hesitates`), which still goes on. */
  readonly keepReciting: boolean;
}

/** A domain event; words heard carry the words themselves, for the screen. */
type ScreenEvent = ListeningEvent & { readonly words?: readonly string[] };

const INITIAL_SCREEN: ScreenState = {
  listening: INITIAL_LISTENING_STATE,
  words: EMPTY_WORDS,
  keepReciting: false,
};

/** The domain's rule (`transition`), and the words kept alongside: emptied by a new listening. */
function reduce(state: ScreenState, event: ScreenEvent): ScreenState {
  const listening = transition(state.listening, event);
  let { words } = state;
  if (event.type === 'opened' && listening !== state.listening) words = EMPTY_WORDS;
  if (event.type === 'words-heard' && state.listening.status === 'listening') {
    words = event.words ?? words;
  }
  // Shown from the first hesitation to the end of the listening.
  const keepReciting =
    listening.status === 'listening' && (state.keepReciting || hesitates(listening));
  return listening === state.listening &&
    words === state.words &&
    keepReciting === state.keepReciting
    ? state
    : { listening, words, keepReciting };
}

const noNote = (): void => undefined;

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Rejects with `failure` when `promise` has not settled after `ms`. */
function withinTime<T>(promise: Promise<T>, ms: number, failure: SpeechFailure): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new SpeechEngineError(failure, `No answer after ${ms} ms`)),
      ms,
    );
  });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

/** The states in which the engine may be listening. */
function isActive(state: ListeningState): boolean {
  return state.status === 'starting' || state.status === 'listening';
}

/**
 * Drives one listening screen: asks for the microphone when needed, starts the engine, searches
 * the passage for every word heard (with the domain's search, never redone here: all the words,
 * then the latest ones alone, `searchHeardWords`; and with the words not final yet,
 * `searchWithPartialWords`), and stops the engine as soon as the screen has its answer. The rules of the states are the domain's (`transition`); this hook only tells it
 * what happened, in the order it happened.
 *
 * The level of the voice does not pass through here: the rosette subscribes to it directly.
 */
export function useListening({
  engine,
  loadVerseIndex,
  autoStart,
  loadHeldTexts,
  note = noNote,
}: ListeningDependencies): Listening {
  const [screen, dispatch] = useReducer(reduce, INITIAL_SCREEN);
  const state = screen.listening;
  /** Each listening has its number: what a previous one says late is ignored. */
  const session = useRef(0);

  // The journal is a help, never a cause.
  const say = useCallback(
    (label: string) => {
      try {
        note(label);
      } catch {
        // Nothing.
      }
    },
    [note],
  );

  const start = useCallback(
    (trigger: 'auto' | 'button') => {
      session.current += 1;
      const current = session.current;
      const isCurrent = () => session.current === current;
      const heardWords: string[] = [];
      // Words and the end are handled in the order the engine gave them, each after the search of
      // the words before it, which may still wait for the index.
      let queue: Promise<void> = Promise.resolve();
      const index = loadVerseIndex();
      // An index that cannot be built is reported once the engine listens (see below).
      index.catch(() => undefined);

      const enqueue = (step: () => Promise<void> | void) => {
        queue = queue.then(step).catch(() => {
          if (isCurrent()) dispatch({ type: 'engine-ended', reason: 'failed' });
        });
      };

      // The audio check (D49): one at a time, beside the words (the engine keeps listening), and
      // again only once more words came. Whatever it finds is announced as words found are.
      let found = false;
      /**
       * The places the audio cannot tell apart (the same words in several places), from the latest
       * check that listed them: shown, as tied places, while the words alone find nothing.
       */
      let audioTied: SearchResult | null = null;
      let checkedAt = 0;
      let checking: Promise<void> | null = null;
      const canCheck = engine.checkHeard !== undefined && loadHeldTexts !== undefined;
      const check = (words: readonly string[], last = false): Promise<void> => {
        checkedAt = words.length;
        const run = (async () => {
          try {
            const result = await checkHeardWords(
              engine,
              await index,
              await loadHeldTexts!(),
              words,
              {
                secondChance: last,
              },
            );
            if (result !== null && isCurrent() && !found) {
              if (result.status === 'found') found = true;
              else audioTied = result;
              // More words may have come during the check: the answer stands for all of them.
              const all = [...heardWords];
              dispatch({ type: 'words-heard', heardWordCount: all.length, result, words: all });
            }
          } catch {
            // A check that fails leaves the answer to the words.
          }
        })();
        checking = run;
        void run.then(() => {
          if (checking === run) checking = null;
        });
        return run;
      };
      const maybeCheck = (words: readonly string[]) => {
        if (!canCheck || found || checking !== null) return;
        if (
          words.length < AUDIO_CHECK.minWords ||
          words.length < checkedAt + AUDIO_CHECK.recheckAfterWords
        ) {
          return;
        }
        void check(words);
      };

      const unsubscribeWords = engine.onWords((words) => {
        if (!isCurrent() || words.length === 0) return;
        heardWords.push(...words);
        const snapshot = [...heardWords];
        enqueue(async () => {
          const searched = searchHeardWords(await index, snapshot);
          if (searched.status === 'found') found = true;
          else maybeCheck(snapshot);
          // Words that place nothing do not hide the places the audio listed.
          const result =
            searched.status === 'not-found' && audioTied !== null ? audioTied : searched;
          if (isCurrent()) {
            dispatch({
              type: 'words-heard',
              heardWordCount: snapshot.length,
              result,
              words: snapshot,
            });
          }
        });
      });
      // Keep reciting (D55): the voice heard in this listening, counted while the engine says a
      // voice is heard. Once the person has recited `maxRecitationMs` without a passage found, the
      // listening ends with what it has, as the engine's own limit would end it.
      let recitedMs = 0;
      let voiceSince: number | null = null;
      let limit: ReturnType<typeof setTimeout> | null = null;
      let ended = false;
      const clearLimit = () => {
        if (limit !== null) clearTimeout(limit);
        limit = null;
      };
      const recitedEnough = () => {
        limit = null;
        if (!isCurrent() || found || ended) return;
        if (engine.finish !== undefined) {
          engine.finish();
          return;
        }
        ended = true;
        engine.stop().catch(() => undefined);
        conclude('finished');
      };
      const countRecitation = (voice: boolean) => {
        const now = Date.now();
        if (voice && voiceSince === null) {
          voiceSince = now;
          limit = setTimeout(recitedEnough, Math.max(0, KEEP_RECITING.maxRecitationMs - recitedMs));
        } else if (!voice && voiceSince !== null) {
          recitedMs += now - voiceSince;
          voiceSince = null;
          clearLimit();
        }
      };

      /** The listening is over: the answer, after a last check when nothing was found. */
      function conclude(reason: SpeechEndReason, failure?: SpeechFailure) {
        enqueue(async () => {
          // Before "nothing found": the check under way, then one with every word heard.
          if (canCheck && !found && reason === 'finished') {
            if (checking !== null) await checking;
            if (
              !found &&
              heardWords.length >= AUDIO_CHECK.minWords &&
              heardWords.length > checkedAt
            ) {
              await check([...heardWords]);
            }
          }
          if (isCurrent()) dispatch({ type: 'engine-ended', reason, failure });
        });
      }
      const unsubscribeEnd = engine.onEnd((reason, failure) => {
        ended = true;
        clearLimit();
        conclude(reason, failure);
      });
      // What the engine does, at once: it is what tells the person the phone hears them. The
      // words of the latest reading that are not final yet are searched too, after the final ones
      // (D45): only a passage found counts, and it closes the listening as any answer does.
      const unsubscribeActivity =
        engine.onActivity?.((activity) => {
          if (!isCurrent()) return;
          countRecitation(activity.voice);
          dispatch({ type: 'activity', activity });
          if (activity.partial.length === 0) return;
          const final = [...heardWords];
          const partial = [...activity.partial];
          enqueue(async () => {
            const result = searchWithPartialWords(await index, final, partial);
            if (result !== null) found = true;
            if (result !== null && isCurrent()) {
              const words = [...final, ...partial];
              dispatch({ type: 'words-heard', heardWordCount: words.length, result, words });
            }
          });
        }) ?? (() => undefined);

      // The first level of the voice says the microphone really gives sound (D87).
      let firstLevel: ReturnType<typeof setTimeout> | null = null;
      let levelHeard = false;
      const unsubscribeLevel = engine.onLevel(() => {
        if (levelHeard || !isCurrent()) return;
        levelHeard = true;
        if (firstLevel !== null) clearTimeout(firstLevel);
        say('listen: first level');
      });

      dispatch({ type: 'opened' });
      say(`listen: start (${trigger})`);
      void (async () => {
        try {
          // Asked of the phone, not of the person: it answers at once, or the microphone is out.
          let permission = await withinTime(
            engine.getMicrophonePermission(),
            START_WATCH.permissionCheckMs,
            'microphone-unavailable',
          );
          say(`listen: permission ${permission}`);
          if (permission === 'undetermined') {
            // The system asks the person: no limit on the time they take.
            permission = await engine.requestMicrophonePermission();
            say(`listen: asked, ${permission}`);
          }
          if (!isCurrent()) return;
          if (permission !== 'granted') {
            dispatch({ type: 'microphone-denied' });
            return;
          }
          say('listen: engine starting');
          await withinTime(engine.start(), START_WATCH.engineStartMs, 'unknown');
          if (!isCurrent()) return;
          say('listen: engine started');
          dispatch({ type: 'listening-started' });
          if (!levelHeard) {
            firstLevel = setTimeout(() => {
              if (isCurrent() && !levelHeard) {
                say(`listen: no level ${START_WATCH.firstLevelMs} ms after the start`);
              }
            }, START_WATCH.firstLevelMs);
          }
          // A search that cannot be built ends the listening as a failure, whatever was heard.
          enqueue(async () => {
            await index;
          });
        } catch (error) {
          say(`listen: start failed: ${failureOf(error)}: ${messageOf(error)}`);
          if (!isCurrent()) return;
          // A start given up on must not open the microphone later.
          engine.stop().catch(() => undefined);
          dispatch({ type: 'start-failed', failure: failureOf(error) });
        }
      })();

      return () => {
        clearLimit();
        if (firstLevel !== null) clearTimeout(firstLevel);
        unsubscribeLevel();
        unsubscribeWords();
        unsubscribeEnd();
        unsubscribeActivity();
      };
    },
    [engine, loadVerseIndex, loadHeldTexts, say],
  );

  // One listening when the screen opens (if it was opened from inside the app); the engine is
  // closed when the screen goes away.
  const unsubscribe = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (autoStart) unsubscribe.current = start('auto');
    return () => {
      session.current += 1;
      unsubscribe.current?.();
      engine.stop().catch(() => undefined);
    };
  }, [engine, start, autoStart]);

  // As soon as the screen has its answer, the microphone is closed. Then the outcome is heard
  // (audit of 27 November 2026, M2): every sound is muted while the microphone is open, so
  // "found" and "error" play once it is closed. Nothing found, a refusal or a stop stay quiet.
  const isOver = state.status !== 'idle' && !isActive(state);
  const outcome = state.status === 'found' ? 'found' : state.status === 'failed' ? 'error' : null;
  useEffect(() => {
    if (!isOver) return;
    let isCurrent = true;
    void engine
      .stop()
      .catch(() => undefined)
      .then(() => {
        if (isCurrent && outcome !== null) playFeedback(outcome);
      });
    return () => {
      isCurrent = false;
    };
  }, [isOver, outcome, engine]);

  const listenAgain = useCallback(() => {
    unsubscribe.current?.();
    unsubscribe.current = start('button');
  }, [start]);

  const status = state.status;
  const stop = useCallback(() => {
    say(`listen: stop pressed (${status})`);
    dispatch({ type: 'stop-requested' });
  }, [say, status]);

  const partial = state.status === 'listening' ? state.partial : EMPTY_WORDS;
  const heardWords = partial.length === 0 ? screen.words : [...screen.words, ...partial];
  return { state, heardWords, keepReciting: screen.keepReciting, listenAgain, stop };
}
