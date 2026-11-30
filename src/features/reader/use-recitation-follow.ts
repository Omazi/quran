import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { isQuranWord } from '@/data/quran';
import {
  failureOf,
  followRecitation,
  previewRecitation,
  startFollowing,
  type FollowState,
  type SpeechEngine,
  type SpeechFailure,
  type Unsubscribe,
} from '@/domain/listening';
import type { VerseRef } from '@/domain/quran';

import { READER_CONFIG } from './config';
import {
  buildFollowTrack,
  nextVerse,
  pagesFollowedByVoice,
  recitationRecap,
  type RecitationRecap,
  type TrackWord,
} from './follow-model';

export type RecitationStatus = 'idle' | 'starting' | 'following' | 'denied' | 'failed';

export interface RecitationFollow {
  readonly status: RecitationStatus;
  /** The words followed, from the verse the recitation started at. */
  readonly track: readonly TrackWord[];
  /**
   * What the screen shows: the confirmed state, with the words the latest reading reaches lit
   * ahead of their confirmation (D68: about 1.2 s sooner). Never a red word that is not confirmed.
   */
  readonly state: FollowState;
  /** The word to keep at the reading line: the word just recited, else the next one. */
  readonly target: TrackWord | null;
  /** The word to read again, exactly as the Uthmani text writes it, or null. */
  readonly rereadWord: string | null;
  /** The level of the voice, for the meter, while following. */
  readonly subscribeToLevel: ((listener: (level: number) => void) => Unsubscribe) | null;
  /** A voice is heard right now (the bar says "Je t'entends"). */
  readonly isHearing: boolean;
  /** The latest words heard, final then not final yet, shown faintly in the bar. */
  readonly heardWords: readonly string[];
  /** What broke, when `status` is `failed`. */
  readonly failure: SpeechFailure | null;
  /** Asks for the microphone if needed, then follows from `from`. */
  readonly start: (from: VerseRef) => void;
  readonly stop: () => void;
  /**
   * What the last recitation left, once it ended by the stop button, a silence or the engine's own
   * end (D91): the words said, the words to review. Null while following, after a failure, or once
   * dismissed; a new start clears it.
   */
  readonly recap: RecitationRecap | null;
  readonly dismissRecap: () => void;
}

export interface RecitationFollowDependencies {
  /** A new engine for each recitation; null where the phone has none. */
  readonly createEngine: () => SpeechEngine | null;
  /** The Uthmani text, the words the voice is matched on; null while it loads. */
  readonly uthmaniTextOf: ((ref: VerseRef) => string) | null;
  /** Pages the voice has just followed from their first word to their last. */
  readonly onPagesFollowed: (pages: readonly number[]) => void;
  /**
   * Starts once, from this verse, as soon as the text is there: the reader opened in follow mode
   * (`/reader/294?follow=1&from=18:10`, where `/voice-follow` leads).
   */
  readonly autoStartFrom?: VerseRef | null;
}

const SECOND_MS = 1000;
/**
 * After the stop button, the longest the reader waits for the engine's last reading (D72) before
 * it stops it: a reading that hangs ends in 20 s (`transcribeTimeoutMs`), one more may follow.
 */
const LAST_READING_LIMIT_MS = 45 * SECOND_MS;

interface Followed {
  readonly track: readonly TrackWord[];
  readonly state: FollowState;
}

/**
 * The follow after `words`: the track lengthened when the recitation nears its end, and the pages
 * followed whole that `counted` does not hold yet (added to it).
 */
function followWords(
  { track, state }: Followed,
  words: readonly string[],
  textOf: (ref: VerseRef) => string,
  counted: Set<number>,
): { followed: Followed; pages: number[] } {
  let longer = track;
  const last = track.at(-1);
  const after = last === undefined ? null : nextVerse(last);
  if (after !== null && state.next >= track.length - READER_CONFIG.follow.extendWithinWords) {
    longer = [...track, ...buildFollowTrack(after, textOf, READER_CONFIG.follow.pagesAhead)];
  }
  const next = followRecitation(
    state,
    longer.map((word) => word.text),
    words,
    FOLLOW_OPTIONS,
  );
  const pages = pagesFollowedByVoice(longer, next).filter((page) => !counted.has(page));
  for (const page of pages) counted.add(page);
  return { followed: { track: longer, state: next }, pages };
}
const NOTHING_YET: FollowState = startFollowing(0);
/** How many of the latest words heard the bar keeps. */
const HEARD_WORDS_KEPT = 6;
const NO_WORDS: readonly string[] = [];
/** A word said in place of the right one is a word of the Quran; a made-up word is no evidence (D70). */
const FOLLOW_OPTIONS = { isQuranWord };

/**
 * Follows a recitation in the vertical reader (spec 3b): opens the microphone when the person
 * taps it (the permission is asked then, in context), matches each word heard on the Uthmani
 * words from the verse at the reading line (`followRecitation`), adds pages ahead as it goes, and
 * stops when the person taps stop, when the app leaves the foreground (a call included), when the
 * engine ends, or after a silence. The pages followed whole are handed over to be counted.
 */
export function useRecitationFollow({
  createEngine,
  uthmaniTextOf,
  onPagesFollowed,
  autoStartFrom = null,
}: RecitationFollowDependencies): RecitationFollow {
  const [status, setStatus] = useState<RecitationStatus>('idle');
  const [failure, setFailure] = useState<SpeechFailure | null>(null);
  const [isHearing, setIsHearing] = useState(false);
  const [finalWords, setFinalWords] = useState<readonly string[]>(NO_WORDS);
  const [partialWords, setPartialWords] = useState<readonly string[]>(NO_WORDS);
  // The engine listening, for the meter; the ref is the same engine for the callbacks.
  const [listening, setListening] = useState<SpeechEngine | null>(null);
  const [followed, setFollowed] = useState<Followed>({ track: [], state: NOTHING_YET });
  /** The follow as last computed, for the listening the stop button lets finish (D72). */
  const followedNow = useRef<Followed>(followed);
  /** Listenings stopped by the person whose last reading has not come yet, and their limit. */
  const finishing = useRef(new Map<SpeechEngine, () => void>());
  const engine = useRef<SpeechEngine | null>(null);
  /** The engine whose microphone is open and followed (`following`), for the stop button. */
  const followingEngine = useRef<SpeechEngine | null>(null);
  const unsubscribe = useRef<Unsubscribe[]>([]);
  const silence = useRef<ReturnType<typeof setTimeout> | null>(null);
  const counted = useRef(new Set<number>());
  /** The track indexes marked to say again during this recitation, for the recap (D91). */
  const missed = useRef(new Set<number>());
  /** When the microphone opened for this recitation. */
  const listeningSince = useRef<number | null>(null);
  const [recap, setRecap] = useState<RecitationRecap | null>(null);
  const latest = useRef({ uthmaniTextOf, onPagesFollowed });
  useEffect(() => {
    latest.current = { uthmaniTextOf, onPagesFollowed };
  });

  const close = useCallback((next: RecitationStatus, why: SpeechFailure | null = null) => {
    if (silence.current !== null) clearTimeout(silence.current);
    silence.current = null;
    for (const stopListening of unsubscribe.current) stopListening();
    unsubscribe.current = [];
    const open = engine.current;
    const wasFollowing = followingEngine.current !== null;
    engine.current = null;
    followingEngine.current = null;
    if (open !== null) void open.stop();
    // A recitation that was heard and ended calmly leaves its recap; a failure says its own words.
    if (wasFollowing && next === 'idle') {
      const { track, state } = followedNow.current;
      const since = listeningSince.current;
      setRecap(
        recitationRecap(track, state, missed.current, since === null ? 0 : Date.now() - since),
      );
    }
    listeningSince.current = null;
    setListening(null);
    setIsHearing(false);
    setPartialWords(NO_WORDS);
    setFailure(next === 'failed' ? (why ?? 'unknown') : null);
    setStatus(next);
  }, []);

  /**
   * The stop button (D72): the microphone closes at once, but the words said just before it are
   * still being read. The engine finishes in the background: its last words only count the pages
   * they complete, on the follow as it was; the screen, and any new follow, never see them.
   */
  const stop = useCallback(() => {
    const open = engine.current;
    const textOf = latest.current.uthmaniTextOf;
    // Still opening (permission, voice model, microphone): nothing was heard, so there is nothing
    // to finish, and `finish` does nothing on an engine that is not listening yet. A real stop
    // makes the opening give up; otherwise the microphone opened a moment later for nobody (D87).
    const isOpening = open !== null && open !== followingEngine.current;
    if (open === null || isOpening || open.finish === undefined || textOf === null) {
      close('idle');
      return;
    }
    let kept = followedNow.current;
    const countedThen = counted.current;
    const done: Unsubscribe[] = [];
    const forget = () => {
      clearTimeout(limit);
      done.forEach((stopListening) => stopListening());
      finishing.current.delete(open);
    };
    const limit = setTimeout(() => {
      forget();
      void open.stop();
    }, LAST_READING_LIMIT_MS);
    // Detached from the screen first: `close` lets go of the engine without stopping it.
    engine.current = null;
    close('idle');
    finishing.current.set(open, () => {
      forget();
      void open.stop();
    });
    done.push(
      open.onWords((words) => {
        const { followed: next, pages } = followWords(kept, words, textOf, countedThen);
        kept = next;
        if (pages.length > 0) latest.current.onPagesFollowed(pages);
      }),
      open.onEnd(forget),
    );
    open.finish();
  }, [close]);

  const listenForSilence = useCallback(() => {
    if (silence.current !== null) clearTimeout(silence.current);
    silence.current = setTimeout(
      () => close('idle'),
      READER_CONFIG.follow.silenceSeconds * SECOND_MS,
    );
  }, [close]);

  const hear = useCallback(
    (words: readonly string[]) => {
      const textOf = latest.current.uthmaniTextOf;
      if (textOf === null) return;
      listenForSilence();
      setFinalWords((kept) => [...kept, ...words].slice(-HEARD_WORDS_KEPT));
      setFollowed((current) => {
        const { followed: next, pages } = followWords(current, words, textOf, counted.current);
        followedNow.current = next;
        // Kept for the recap: a word once to say again stays to review (D91).
        if (next.state.reread !== null) missed.current.add(next.state.reread);
        if (pages.length > 0) {
          // After the update, outside the state's own function.
          setTimeout(() => latest.current.onPagesFollowed(pages), 0);
        }
        return next;
      });
    },
    [listenForSilence],
  );

  const start = useCallback(
    (from: VerseRef) => {
      const textOf = latest.current.uthmaniTextOf;
      if (engine.current !== null || textOf === null) return;
      const created = createEngine();
      if (created === null) {
        setStatus('failed');
        return;
      }
      engine.current = created;
      counted.current = new Set();
      missed.current = new Set();
      listeningSince.current = null;
      setRecap(null);
      const fresh: Followed = {
        track: buildFollowTrack(from, textOf, READER_CONFIG.follow.pagesAhead),
        state: NOTHING_YET,
      };
      followedNow.current = fresh;
      setFollowed(fresh);
      setStatus('starting');
      setFailure(null);
      setFinalWords(NO_WORDS);
      setPartialWords(NO_WORDS);
      unsubscribe.current = [
        created.onWords(hear),
        created.onEnd((reason, why) => close(reason === 'failed' ? 'failed' : 'idle', why ?? null)),
        created.onActivity?.((activity) => {
          if (engine.current !== created) return;
          setIsHearing(activity.voice);
          setPartialWords(activity.partial);
        }) ?? (() => undefined),
      ];
      void (async () => {
        try {
          let permission = await created.getMicrophonePermission();
          if (permission === 'undetermined') {
            permission = await created.requestMicrophonePermission();
          }
          if (engine.current !== created) return;
          if (permission !== 'granted') {
            close('denied');
            return;
          }
          await created.start();
          if (engine.current !== created) {
            // Stopped or left while it opened: a microphone that opened for nobody is closed
            // again (a listening finishing after the stop button keeps its own, D72).
            if (!finishing.current.has(created)) void created.stop();
            return;
          }
          followingEngine.current = created;
          listeningSince.current = Date.now();
          setListening(created);
          setStatus('following');
          listenForSilence();
        } catch (error) {
          if (engine.current === created) close('failed', failureOf(error));
        }
      })();
    },
    [close, createEngine, hear, listenForSilence],
  );

  // Leaving for the background ends the listening: the home screen, the phone locked. Only the
  // background: the system's own microphone question makes the app `inactive` while it shows,
  // and ending there closed the very first follow the moment the person said yes. A call is
  // told by the engine itself (an interruption ends it).
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'background') return;
      if (engine.current !== null) close('idle');
      // No reading starts in the background, where iOS refuses the GPU (D57): a listening still
      // finishing after the stop button gives up its last reading.
      [...finishing.current.values()].forEach((stopIt) => stopIt());
    });
    return () => subscription.remove();
  }, [close]);

  const hasAutoStarted = useRef(false);
  useEffect(() => {
    if (autoStartFrom === null || uthmaniTextOf === null || hasAutoStarted.current) return;
    hasAutoStarted.current = true;
    start(autoStartFrom);
  }, [autoStartFrom, start, uthmaniTextOf]);

  // Leaving the reader closes the microphone, and stops the listenings still finishing.
  useEffect(() => {
    const stillFinishing = finishing.current;
    return () => {
      close('idle');
      [...stillFinishing.values()].forEach((stopIt) => stopIt());
    };
  }, [close]);

  const { track, state: confirmed } = followed;
  const isActive = status === 'starting' || status === 'following';
  const state = useMemo(
    () =>
      isActive && partialWords.length > 0
        ? previewRecitation(
            confirmed,
            track.map((word) => word.text),
            partialWords,
            FOLLOW_OPTIONS,
          )
        : confirmed,
    [confirmed, isActive, partialWords, track],
  );
  const dismissRecap = useCallback(() => setRecap(null), []);
  const targetIndex = state.current ?? state.next;
  return {
    status,
    track: isActive ? track : [],
    state,
    target: isActive ? (track[Math.min(targetIndex, track.length - 1)] ?? null) : null,
    rereadWord: isActive && state.reread !== null ? (track[state.reread]?.text ?? null) : null,
    subscribeToLevel: status === 'following' ? (listening?.onLevel ?? null) : null,
    isHearing: isActive && isHearing,
    heardWords: isActive ? [...finalWords, ...partialWords].slice(-HEARD_WORDS_KEPT) : NO_WORDS,
    failure,
    start,
    stop,
    recap,
    dismissRecap,
  };
}
