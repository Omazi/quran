import {
  firstRepeatStep,
  nextItemIndex,
  nextRepeatStep,
  previousVerseIndex,
  sayBackSilenceMs,
  type ListeningItem,
  type RepeatPlan,
  type RepeatStep,
} from '@/domain/audio';
import type { VerseRef } from '@/domain/quran';

/** What the player says about the recording it holds. */
export interface PlayerStatus {
  readonly positionMs: number;
  readonly durationMs: number;
  /** True once, when the recording has just reached its end. */
  readonly finished: boolean;
  /**
   * Whether the player plays now. The lock screen, the headphones or a call can pause it without
   * the app asking: the session follows. Absent: the session only knows what it asked.
   */
  readonly isPlaying?: boolean;
  /** The player could not load or play the recording (a stream without network). */
  readonly error?: string | null;
}

/** The part of a player the session uses: `expo-recitation-player.ts` on the phone. */
export interface RecitationPlayerPort {
  load(uri: string): void;
  play(): void;
  pause(): void;
  /** Returns the function that stops listening. */
  onStatus(listener: (status: PlayerStatus) => void): () => void;
  /** The speed of the voice (rule 17), kept for the recordings loaded after. */
  setRate?(rate: number): void;
  release(): void;
}

/** Waits `ms` then calls `done`; returns the function that cancels the wait. */
export interface SilenceTimer {
  start(ms: number, done: () => void): () => void;
}

interface Playing {
  readonly item: ListeningItem;
  /** Place in the queue; null during a repetition. */
  readonly index: number | null;
  /** The step of the repetition; null when listening straight on. */
  readonly step: RepeatStep | null;
}

export type SessionState =
  | { readonly phase: 'idle' }
  | { readonly phase: 'ended' }
  | (Playing & {
      readonly phase: 'playing' | 'paused';
      readonly positionMs: number;
      /** The length of the recording, once the player knows it; 0 before. */
      readonly durationMs: number;
    })
  | (Playing & { readonly phase: 'sayBack'; readonly silenceMs: number })
  /**
   * The recording cannot be played: `offline` when it is not downloaded and its stream cannot be
   * reached (rule 11, the bubble `listen-offline`); `failed` when a downloaded file did not play.
   */
  | (Playing & { readonly phase: 'unavailable'; readonly reason: 'offline' | 'failed' });

export interface ListeningSessionOptions {
  readonly player: RecitationPlayerPort;
  readonly timer: SilenceTimer;
  /** The address to play a recording from (downloaded file or stream), or null (rule 11). */
  readonly sourceOf: (recording: VerseRef) => string | null;
  readonly onChange?: (state: SessionState) => void;
}

const IDLE: SessionState = { phase: 'idle' };

/** The silence of the phone's clock. */
export const systemSilenceTimer: SilenceTimer = {
  start(ms, done) {
    const handle = setTimeout(done, ms);
    return () => clearTimeout(handle);
  },
};

/**
 * Plays a queue of verses, or a repetition with its silences, on one player. It knows nothing of
 * the screen: the reader reads `state()` and lights the word with `followAt`. Listening never
 * writes the reading log nor waters the garden (rule 14).
 */
export function createListeningSession({
  player,
  timer,
  sourceOf,
  onChange,
}: ListeningSessionOptions) {
  let state: SessionState = IDLE;
  let queue: readonly ListeningItem[] = [];
  let plan: RepeatPlan | null = null;
  let cancelSilence: (() => void) | null = null;
  let rate = 1;
  /** The recording is a downloaded file (its failure is not a missing network). */
  let isLocalFile = false;
  /** The player has said it plays the current recording: from then on, its pauses are followed. */
  let hasStarted = false;
  /** The length of the listen a paused silence follows: the silence starts again on resume. */
  let pausedListenMs: number | null = null;
  /** The length of the last listen, which the silence after it lasts. */
  let lastListenMs = 0;

  function set(next: SessionState): void {
    state = next;
    onChange?.(next);
  }

  function clearSilence(): void {
    cancelSilence?.();
    cancelSilence = null;
  }

  function start(playing: Playing): void {
    clearSilence();
    hasStarted = false;
    const uri = sourceOf(playing.item.recording);
    if (uri === null) {
      player.pause();
      set({ ...playing, phase: 'unavailable', reason: 'offline' });
      return;
    }
    isLocalFile = uri.startsWith('file:');
    player.load(uri);
    player.setRate?.(rate);
    player.play();
    set({ ...playing, phase: 'playing', positionMs: 0, durationMs: 0 });
  }

  function end(): void {
    clearSilence();
    player.pause();
    set({ phase: 'ended' });
  }

  function playIndex(index: number): void {
    const item = queue[index];
    if (item === undefined) throw new RangeError(`No item ${index} in a queue of ${queue.length}`);
    start({ item, index, step: null });
  }

  function playStep(step: RepeatStep): void {
    start({ item: { kind: 'verse', verse: step.verse, recording: step.verse }, index: null, step });
  }

  function keepSilence(step: RepeatStep, listenLengthMs: number): void {
    const silenceMs = sayBackSilenceMs(listenLengthMs);
    set({
      item: { kind: 'verse', verse: step.verse, recording: step.verse },
      index: null,
      step,
      phase: 'sayBack',
      silenceMs,
    });
    cancelSilence = timer.start(silenceMs, () => {
      cancelSilence = null;
      lastListenMs = listenLengthMs;
      afterRepeatStep(step, listenLengthMs);
    });
    lastListenMs = listenLengthMs;
  }

  function afterRepeatStep(current: RepeatStep, listenLengthMs: number): void {
    if (plan === null) return;
    const next = nextRepeatStep(plan, current);
    if (next === null) return end();
    if (next.kind === 'listen') return playStep(next);
    keepSilence(next, listenLengthMs);
  }

  function onFinished(durationMs: number): void {
    if (state.phase !== 'playing') return;
    if (state.step !== null) return afterRepeatStep(state.step, durationMs);
    const next = state.index === null ? null : nextItemIndex(queue, state.index);
    if (next === null) end();
    else playIndex(next);
  }

  function onPlayerStatus(status: PlayerStatus): void {
    if (status.finished) {
      onFinished(Math.max(0, status.durationMs));
      return;
    }
    if ((state.phase === 'playing' || state.phase === 'paused') && status.error) {
      player.pause();
      set({ ...state, phase: 'unavailable', reason: isLocalFile ? 'failed' : 'offline' });
      return;
    }
    if (state.phase === 'playing') {
      if (status.isPlaying === true) hasStarted = true;
      // Paused from outside the app (lock screen, headphones, a call): the bar says so.
      if (hasStarted && status.isPlaying === false) {
        set({ ...state, phase: 'paused', positionMs: status.positionMs });
        return;
      }
      set({ ...state, positionMs: status.positionMs, durationMs: status.durationMs });
      return;
    }
    // Played again from outside the app (lock screen, headphones).
    if (state.phase === 'paused' && status.isPlaying === true) {
      hasStarted = true;
      set({ ...state, phase: 'playing', positionMs: status.positionMs });
    }
  }

  const stopListening = player.onStatus(onPlayerStatus);

  return {
    state: (): SessionState => state,

    /** Plays `items` from `startIndex` (see `startIndexFor`), item after item. */
    playQueue(items: readonly ListeningItem[], startIndex: number): void {
      if (!Number.isSafeInteger(startIndex) || startIndex < 0 || startIndex >= items.length) {
        throw new RangeError(`No item ${startIndex} in a queue of ${items.length}`);
      }
      queue = items;
      plan = null;
      playIndex(startIndex);
    },

    /**
     * Swaps the queue while its item `index` plays, without starting it again: the stop chosen
     * changed (the end of the page, of the surah). Nothing during a repetition.
     */
    replaceQueue(items: readonly ListeningItem[], index: number): void {
      if (state.phase === 'idle' || state.phase === 'ended' || state.index === null) return;
      const item = items[index];
      const heard = state.item;
      const isHeard =
        item !== undefined &&
        item.kind === heard.kind &&
        item.recording.surah === heard.recording.surah &&
        item.recording.verse === heard.recording.verse;
      if (!isHeard) throw new RangeError(`Item ${index} is not the one being heard`);
      queue = items;
      set({ ...state, index });
    },

    playRepeat(repeatPlan: RepeatPlan): void {
      queue = [];
      plan = repeatPlan;
      playStep(firstRepeatStep(repeatPlan));
    },

    /** Pauses the voice, or the silence to say the verse back (it starts again on resume). */
    pause(): void {
      if (state.phase === 'sayBack') {
        clearSilence();
        pausedListenMs = lastListenMs;
        const { item, index, step } = state;
        set({ item, index, step, phase: 'paused', positionMs: 0, durationMs: 0 });
        return;
      }
      if (state.phase !== 'playing') return;
      player.pause();
      set({ ...state, phase: 'paused' });
    },

    resume(): void {
      if (state.phase !== 'paused') return;
      if (state.step?.kind === 'sayBack' && pausedListenMs !== null) {
        const listenMs = pausedListenMs;
        pausedListenMs = null;
        keepSilence(state.step, listenMs);
        return;
      }
      // Its next report says it plays again; until then a report of « not playing » is old.
      hasStarted = false;
      player.play();
      set({ ...state, phase: 'playing' });
    },

    /** The speed of the voice (rule 17), now and for every recording after. */
    setSpeed(next: number): void {
      rate = next;
      player.setRate?.(next);
    },

    /** The next item of the queue; nothing during a repetition or at the end (rule 5). */
    next(): void {
      if (state.phase === 'idle' || state.phase === 'ended' || state.index === null) return;
      const next = nextItemIndex(queue, state.index);
      if (next !== null) playIndex(next);
    },

    /** The verse before, skipping the basmala; nothing during a repetition or at the start. */
    previous(): void {
      if (state.phase === 'idle' || state.phase === 'ended' || state.index === null) return;
      const previous = previousVerseIndex(queue, state.index);
      if (previous !== null) playIndex(previous);
    },

    stop(): void {
      clearSilence();
      pausedListenMs = null;
      player.pause();
      plan = null;
      queue = [];
      set(IDLE);
    },

    /** Lets the player go; the session is not used after. */
    dispose(): void {
      clearSilence();
      stopListening();
      player.pause();
      player.release();
    },
  };
}

export type ListeningSession = ReturnType<typeof createListeningSession>;
