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
}

/** The part of a player the session uses: `expo-recitation-player.ts` on the phone. */
export interface RecitationPlayerPort {
  load(uri: string): void;
  play(): void;
  pause(): void;
  /** Returns the function that stops listening. */
  onStatus(listener: (status: PlayerStatus) => void): () => void;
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
  | (Playing & { readonly phase: 'playing' | 'paused'; readonly positionMs: number })
  | (Playing & { readonly phase: 'sayBack'; readonly silenceMs: number })
  /** The recording is neither downloaded nor reachable (offline): the reader says so. */
  | (Playing & { readonly phase: 'unavailable' });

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
    const uri = sourceOf(playing.item.recording);
    if (uri === null) {
      player.pause();
      set({ ...playing, phase: 'unavailable' });
      return;
    }
    player.load(uri);
    player.play();
    set({ ...playing, phase: 'playing', positionMs: 0 });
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

  function afterRepeatStep(current: RepeatStep, listenLengthMs: number): void {
    if (plan === null) return;
    const next = nextRepeatStep(plan, current);
    if (next === null) return end();
    if (next.kind === 'listen') return playStep(next);
    const silenceMs = sayBackSilenceMs(listenLengthMs);
    set({
      item: { kind: 'verse', verse: next.verse, recording: next.verse },
      index: null,
      step: next,
      phase: 'sayBack',
      silenceMs,
    });
    cancelSilence = timer.start(silenceMs, () => {
      cancelSilence = null;
      afterRepeatStep(next, listenLengthMs);
    });
  }

  function onFinished(durationMs: number): void {
    if (state.phase !== 'playing') return;
    if (state.step !== null) return afterRepeatStep(state.step, durationMs);
    const next = state.index === null ? null : nextItemIndex(queue, state.index);
    if (next === null) end();
    else playIndex(next);
  }

  const stopListening = player.onStatus((status) => {
    if (status.finished) {
      onFinished(Math.max(0, status.durationMs));
      return;
    }
    if (state.phase === 'playing') set({ ...state, positionMs: status.positionMs });
  });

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

    playRepeat(repeatPlan: RepeatPlan): void {
      queue = [];
      plan = repeatPlan;
      playStep(firstRepeatStep(repeatPlan));
    },

    pause(): void {
      if (state.phase !== 'playing') return;
      player.pause();
      set({ ...state, phase: 'paused' });
    },

    resume(): void {
      if (state.phase !== 'paused') return;
      player.play();
      set({ ...state, phase: 'playing' });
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
