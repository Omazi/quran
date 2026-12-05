import { useState } from 'react';
import {
  useAnimatedReaction,
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { noteWorkletError } from '@/ui';

import {
  chooseGoal,
  hurryScene,
  momentStart,
  sceneSpan,
  stepScene,
  stepVerse,
  verseLineAt,
  type VerseLines,
} from './story-clock';
import { litWords, type StoryMarks } from './story-math';
import { storyPositionAt } from './story-track';

/** The recited line's state, on the UI thread (`VerseState`, one value each). */
export interface VerseClock {
  readonly lit: SharedValue<number>;
  readonly line: SharedValue<number>;
  readonly shown: SharedValue<number>;
}

/** The two places of the stage (story-clock.ts) and what follows the scene. */
export interface StoryClock {
  /** What the garden has become, in pages of the story: it walks to the page chosen, on its clock. */
  readonly scene: SharedValue<number>;
  /** Where the pages are under the finger, in pages of the story. */
  readonly linked: SharedValue<number>;
  /** The place in the story of the page chosen: where the scene goes. */
  readonly target: SharedValue<number>;
  /** How fast the scene walks, in pages of the story a second. */
  readonly speed: SharedValue<number>;
  /**
   * How much the scene's own pieces show: 1, but for the instant the scene is set on a far page's
   * state without walking through the pages flicked past (`stepScene`).
   */
  readonly veil: SharedValue<number>;
  readonly verse: VerseClock;
  /** The pages of the story whose garden pictures are mounted now, both ends included. */
  readonly span: readonly [number, number];
}

export interface StoryClockInput {
  /** The pager's position, and the page it rests on or slides to (set when the finger lifts). */
  readonly pagerPosition: SharedValue<number>;
  readonly pagerTarget: SharedValue<number>;
  /** The page shown when the stage opens: the scene starts there, at rest. */
  readonly page: number;
  /** The place of each page of the flow in the story (story-track.ts): where the scene goes. */
  readonly stops: readonly number[];
  /**
   * The places the pages stand at under the finger (`linked`). The same as `stops`, but for the
   * page the person touches (D113): its revived place, whether the water is back yet or not, so
   * that the water coming back never moves what follows the finger.
   */
  readonly linkStops: readonly number[];
  /** Where the recited line rests on each page (`verseAt`, or the page's place in the story). */
  readonly verseStops: readonly number[];
  /** Counts the touches that skip the moment the scene plays (D113); never read on the long story. */
  readonly skips: SharedValue<number>;
  /** With Reduce Motion on the short track (D113): the scene fades to each state, never walks. */
  readonly jumps: boolean;
  readonly marks: StoryMarks;
  /** The lines of the recited verse and how many words Al-Fatiha has (none until it is loaded). */
  readonly lines: VerseLines;
  readonly words: number;
}

/** Two pages of the story packed in one number, to tell React of both at once. */
const SPAN_BASE = 1000;

/**
 * Runs the clock of the story at every frame, from inside the pager (it reads the pager's own
 * values). Nothing here is React state but the span of garden pictures to mount, which changes a
 * few times per page.
 */
export function useStoryClock({
  pagerPosition,
  pagerTarget,
  page,
  stops,
  linkStops,
  verseStops,
  skips,
  jumps,
  marks,
  lines,
  words,
}: StoryClockInput): StoryClock {
  const start = stops[page] ?? 0;
  const verseStart = verseStops[page] ?? start;
  const scene = useSharedValue(start);
  const target = useSharedValue(start);
  const velocity = useSharedValue(0);
  const speed = useSharedValue(0);
  const cruise = useSharedValue(1);
  const accel = useSharedValue(1);
  const veil = useSharedValue(1);
  const jumpTo = useSharedValue(Number.NaN);
  const hurryTo = useSharedValue(Number.NaN);
  const hurry = useSharedValue(0);
  const lit = useSharedValue(litWords(verseStart, words));
  const line = useSharedValue(verseLineAt(litWords(verseStart, words), lines));
  // The counter starts at 0 with the screen (onboarding-screen.tsx): no touch is seen yet.
  const skipsSeen = useSharedValue(0);
  const shown = useSharedValue(1);
  /** The words known when the verse's state was last set: it is set again once they load. */
  const wordsKnown = useSharedValue(words);
  const linked = useDerivedValue(() => storyPositionAt(pagerPosition.get(), linkStops));
  // The gardens the scene needs: those of the walk, from where it is to the page chosen, until it
  // arrives; then the page's own and its neighbours'.
  const atRest = sceneSpan(start, start, marks);
  const spanFrom = useSharedValue(atRest[0]);
  const spanTo = useSharedValue(atRest[1]);
  const [span, setSpan] = useState(atRest[0] * SPAN_BASE + atRest[1]);

  const step = (timeSincePreviousFrame: number | null) => {
    'worklet';
    const dt = Math.min(0.05, (timeSincePreviousFrame ?? 16) / 1000);
    const lastPage = stops.length - 1;
    const chosen = Math.max(0, Math.min(lastPage, Math.round(pagerTarget.get())));
    const goal = stops[chosen] ?? 0;
    let state = {
      value: scene.get(),
      velocity: velocity.get(),
      cruise: cruise.get(),
      accel: accel.get(),
      veil: veil.get(),
      jumpTo: jumpTo.get(),
      hurryTo: hurryTo.get(),
      hurry: hurry.get(),
    };
    if (skips.get() !== skipsSeen.get()) {
      // A touch: what is left of the moment playing is played in a quarter of a second (D113).
      skipsSeen.set(skips.get());
      state = hurryScene(state, target.get());
    }
    if (goal !== target.get()) {
      // A page is chosen: the scene goes there from where it is, at the pace of the way left; or,
      // when the page is further than its own moment, it will be set on the state that moment
      // starts from (the pages flicked past are not played).
      state = chooseGoal(
        state,
        goal,
        momentStart(stops, chosen, state.value),
        marks,
        target.get(),
        jumps,
      );
      if (Number.isNaN(state.jumpTo)) {
        // The gardens from where the scene is to where it goes. What a walk sent elsewhere
        // leaves behind is out of sight (a layer shows only on its own pages): the garden keeps
        // it mounted until the pages rest, within its budget (steady-layers.ts, D69).
        const [first, last] = sceneSpan(state.value, goal, marks);
        spanFrom.set(first);
        spanTo.set(last);
      }
      target.set(goal);
    }
    const wasToJump = !Number.isNaN(state.jumpTo);
    state = stepScene(state, goal, marks, dt);
    if (wasToJump && Number.isNaN(state.jumpTo)) {
      // Set on the state its moment starts from, out of sight: the gardens of that moment only.
      const [first, last] = sceneSpan(state.value, goal, marks);
      spanFrom.set(first);
      spanTo.set(last);
    } else if (state.value === goal) {
      // Arrived: the page's own garden and its neighbours'.
      const [first, last] = sceneSpan(goal, goal, marks);
      if (spanFrom.get() !== first || spanTo.get() !== last) {
        spanFrom.set(first);
        spanTo.set(last);
      }
    }
    scene.set(state.value);
    velocity.set(state.velocity);
    cruise.set(state.cruise);
    accel.set(state.accel);
    veil.set(state.veil);
    jumpTo.set(state.jumpTo);
    hurryTo.set(state.hurryTo);
    hurry.set(state.hurry);
    speed.set(Math.abs(state.velocity));

    if (words === 0) return;
    const targetLit = litWords(verseStops[chosen] ?? goal, words);
    if (wordsKnown.get() !== words) {
      // Al-Fatiha has just loaded: the line of the page shown, as it rests.
      wordsKnown.set(words);
      lit.set(targetLit);
      line.set(verseLineAt(targetLit, lines));
      shown.set(1);
      return;
    }
    const verse = stepVerse(
      { lit: lit.get(), line: line.get(), shown: shown.get() },
      targetLit,
      lines,
      dt,
    );
    lit.set(verse.lit);
    line.set(verse.line);
    shown.set(verse.shown);
  };
  useFrameCallback((frame) => {
    'worklet';
    // An error skips a frame of the story, it never closes the app (D71).
    try {
      step(frame.timeSincePreviousFrame);
    } catch (error) {
      noteWorkletError('story clock', error);
    }
  });

  useAnimatedReaction(
    () => spanFrom.get() * SPAN_BASE + spanTo.get(),
    (now, before) => {
      if (now !== before) scheduleOnRN(setSpan, now);
    },
  );

  return {
    scene,
    linked,
    target,
    speed,
    veil,
    verse: { lit, line, shown },
    span: [Math.floor(span / SPAN_BASE), span % SPAN_BASE],
  };
}
