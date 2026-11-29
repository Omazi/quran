import { useCallback, useEffect, useReducer, useRef } from 'react';

import { READER_CONFIG } from './config';
import {
  advanceDropMoment,
  dropTimings,
  IDLE_MOMENT,
  type DropMoment,
  type DropMomentEvent,
  type DropTimings,
} from './drop-moment';
import { playFeedback } from './feedback-events';
import type { CountedPageEvent } from './use-reader';

const SECOND_MS = 1000;

export interface DropMomentGeometry {
  /** Where the drop starts and where it lands, in points from the top of the screen. */
  readonly fromY: number;
  readonly toY: number;
}

/** The fall of a drop: where it goes and how long it takes. */
export interface DropFall extends DropMomentGeometry {
  readonly timings: DropTimings;
}

/** A drop on its way to the pill, one per page that counted (D65). */
export interface PlayedDrop {
  /** The number of its page's event: a new drop for each page that counts. */
  readonly id: number;
  /**
   * The scroll moved it before its page counted (D65): the screen's scroll drop finishes its fall
   * from where it is and says when it lands (`land`). Otherwise it forms and falls on its own, for
   * the time `fall` gives.
   */
  readonly isScrollLinked: boolean;
  readonly fall: DropFall;
}

export interface PlayedDropMoment {
  readonly moment: DropMoment;
  /** The drops falling now; empty when none. */
  readonly drops: readonly PlayedDrop[];
  /** A drop the scroll moved has landed in the pill. */
  readonly land: (dropId: number) => void;
}

interface PlayedState {
  readonly moment: DropMoment;
  readonly drops: readonly PlayedDrop[];
  /** How many drops reached the pill (or were received at once with Reduce Motion). */
  readonly splashes: number;
}

type PlayedEvent =
  | (Extract<DropMomentEvent, { type: 'counted' }> & { readonly drop: PlayedDrop })
  | Exclude<DropMomentEvent, { type: 'counted' }>;

/** The moment, its drops, and the splashes: a drop lives from its page's count to its landing. */
function play(state: PlayedState, event: PlayedEvent): PlayedState {
  const moment = advanceDropMoment(state.moment, event);
  if (moment === state.moment) return state;
  const falling = moment.phase === 'falling' ? moment.drops.map((drop) => drop.id) : [];
  const known = event.type === 'counted' ? [...state.drops, event.drop] : state.drops;
  const isSplash =
    event.type === 'landed' || (event.type === 'counted' && moment.phase === 'received');
  return {
    moment,
    drops: known.filter((drop) => falling.includes(drop.id)),
    splashes: state.splashes + (isSplash ? 1 : 0),
  };
}

const NOTHING_PLAYED: PlayedState = { moment: IDLE_MOMENT, drops: [], splashes: 0 };

/**
 * Plays the moment of the pages that count (`drop-moment.ts`) with the screen's clock: each page's
 * drop falls, the counter moves when each lands, the pill says what grew when the last one has,
 * then leaves. A drop the scroll moved (D65) lands when the screen says so; the others when their
 * time is up. The sound of each falling drop, and the sound and haptic of each landing, are asked
 * for by name (`feedback-events.ts`), on the landing itself (apple-design › Multimodal feedback:
 * the same frame); with Reduce Motion only the landing plays.
 */
export function useDropMoment(
  counted: readonly CountedPageEvent[],
  isMotionReduced: boolean,
  geometryOf: (event: CountedPageEvent) => DropMomentGeometry,
  isScrollLinked: (event: CountedPageEvent) => boolean,
): PlayedDropMoment {
  const [{ moment, drops, splashes }, dispatch] = useReducer(play, NOTHING_PLAYED);
  const seen = useRef(0);
  const latest = useRef({ geometryOf, isScrollLinked });
  useEffect(() => {
    latest.current = { geometryOf, isScrollLinked };
  });

  useEffect(() => {
    for (const event of counted) {
      if (event.sequence <= seen.current) continue;
      seen.current = event.sequence;
      const { fromY, toY } = latest.current.geometryOf(event);
      dispatch({
        type: 'counted',
        feedback: event.feedback,
        dropId: event.sequence,
        isMotionReduced,
        drop: {
          id: event.sequence,
          isScrollLinked: latest.current.isScrollLinked(event),
          fall: { fromY, toY, timings: dropTimings(fromY, toY) },
        },
      });
    }
  }, [counted, isMotionReduced]);

  // Each drop that starts falling: its sound now; its landing when its time is up. A drop the
  // scroll moved lands sooner, when the screen says so (gravity finishes it in less than the whole
  // time-based drop): its timer is only there so that it lands even if the screen stops drawing it
  // (Reduce Motion turned on meanwhile). Timed once, when the drop starts.
  const started = useRef(new Set<number>());
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  useEffect(() => {
    for (const drop of drops) {
      if (started.current.has(drop.id)) continue;
      started.current.add(drop.id);
      playFeedback('drop');
      timers.current.set(
        drop.id,
        setTimeout(() => {
          timers.current.delete(drop.id);
          dispatch({ type: 'landed', dropId: drop.id });
        }, drop.fall.timings.totalMs),
      );
    }
  }, [drops]);
  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const timer of pending.values()) clearTimeout(timer);
      pending.clear();
    };
  }, []);

  // Each landing: its sound and haptic.
  useEffect(() => {
    if (splashes > 0) playFeedback('drop-received');
  }, [splashes]);

  // Every drop is received: the pill stays a few seconds.
  const id = moment.phase === 'received' ? moment.id : null;
  useEffect(() => {
    if (id === null) return;
    const timer = setTimeout(
      () => dispatch({ type: 'expired', id }),
      READER_CONFIG.dropPill.visibleSeconds * SECOND_MS,
    );
    return () => clearTimeout(timer);
  }, [id]);

  const land = useCallback((dropId: number) => {
    const timer = timers.current.get(dropId);
    if (timer !== undefined) clearTimeout(timer);
    timers.current.delete(dropId);
    dispatch({ type: 'landed', dropId });
  }, []);
  return { moment, drops, land };
}
