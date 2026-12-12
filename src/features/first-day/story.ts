/**
 * The first day told by the home itself (D150, the owner's « Oui, construis-la » of 11 December
 * 2026 on `gen/entree-v3/jardin/intro-premier-jour.jpg`): no pages to turn, four moments on the
 * home, at its own framing.
 *
 * 1. The earth: the bare earth at dawn, a gold ring where to touch.
 * 2. The water: a drop falls into the basin, the water fills the channels, floods the plain into
 *    the lake, and the day rises.
 * 3. Time: the finger held on the thread of water makes the hizb pass, the garden grows; lifted,
 *    time goes on without reading and the garden dries.
 * 4. The goal: the garden is back at day one, the glass sheet of the goal rises.
 *
 * Pure: the moment in, the next moment out, and what each moment shows as plain descriptions.
 * Which garden, which words, which sky are made concrete by `use-first-day.ts`.
 */

import { FIRST_DAY_STORY } from './config';

export { FIRST_DAY_STORY };

export type StoryPhase =
  | 'earth'
  | 'drop'
  | 'water'
  | 'flood'
  | 'lake'
  | 'growing'
  | 'drying'
  | 'goal'
  | 'leaving'
  | 'done';

export interface StoryState {
  readonly phase: StoryPhase;
  /** The hizb the thread reads, 1 to 60 (1 until the finger moves it). */
  readonly hizb: number;
  /** Days without reading since the finger left the thread, 0 to `droughtDays`. */
  readonly days: number;
  /** The drought has been seen to its end once: the goal may follow. */
  readonly hasDried: boolean;
}

export type StoryEvent =
  | { readonly type: 'touchEarth' }
  | { readonly type: 'dropLanded' }
  | { readonly type: 'waterFilled' }
  | { readonly type: 'flooded' }
  /** Straight to the lake and its thread (the check, and nothing else). */
  | { readonly type: 'skipToThread' }
  | { readonly type: 'holdThread'; readonly hizb: number }
  | { readonly type: 'moveThread'; readonly hizb: number }
  | { readonly type: 'releaseThread' }
  | { readonly type: 'dayPassed' }
  /** The goal follows: after the drought, or asked (VoiceOver's « Continuer »). */
  | { readonly type: 'continue' }
  /** « Passer »: to the goal, never out of the introduction (a garden needs a pace, D113). */
  | { readonly type: 'skip' }
  | { readonly type: 'finish' }
  | { readonly type: 'left' };

/** The moments the iOS check can open, each at rest. */
export type StoryRest = 'earth' | 'lake' | 'growing' | 'dried' | 'goal';

const CHECK_HIZB = 40;

export function startStory(at: StoryRest = 'earth'): StoryState {
  const base: StoryState = { phase: 'earth', hizb: 1, days: 0, hasDried: false };
  switch (at) {
    case 'earth':
      return base;
    case 'lake':
      return { ...base, phase: 'lake' };
    case 'growing':
      return { ...base, phase: 'growing', hizb: CHECK_HIZB };
    case 'dried':
      return {
        ...base,
        phase: 'drying',
        hizb: CHECK_HIZB,
        days: FIRST_DAY_STORY.droughtDays,
        hasDried: true,
      };
    case 'goal':
      return { ...base, phase: 'goal' };
  }
}

function clampHizb(hizb: number): number {
  return Math.min(FIRST_DAY_STORY.hizbCount, Math.max(1, Math.round(hizb)));
}

const ON_THE_THREAD: readonly StoryPhase[] = ['lake', 'growing', 'drying'];
const BEFORE_THE_GOAL: readonly StoryPhase[] = [
  'earth',
  'drop',
  'water',
  'flood',
  'lake',
  'growing',
  'drying',
];

/** The next moment. An event that means nothing now returns the same state (same object). */
export function advanceStory(state: StoryState, event: StoryEvent): StoryState {
  const { phase } = state;
  switch (event.type) {
    case 'touchEarth':
      return phase === 'earth' ? { ...state, phase: 'drop' } : state;
    case 'dropLanded':
      return phase === 'drop' ? { ...state, phase: 'water' } : state;
    case 'waterFilled':
      return phase === 'water' ? { ...state, phase: 'flood' } : state;
    case 'flooded':
      return phase === 'flood' ? { ...state, phase: 'lake' } : state;
    case 'skipToThread':
      return BEFORE_THE_GOAL.includes(phase)
        ? { ...state, phase: 'lake', hizb: 1, days: 0 }
        : state;
    case 'holdThread':
      if (!ON_THE_THREAD.includes(phase)) return state;
      return { ...state, phase: 'growing', hizb: clampHizb(event.hizb), days: 0 };
    case 'moveThread': {
      if (phase !== 'growing') return state;
      const hizb = clampHizb(event.hizb);
      return hizb === state.hizb ? state : { ...state, hizb };
    }
    case 'releaseThread':
      return phase === 'growing' ? { ...state, phase: 'drying', days: 0 } : state;
    case 'dayPassed': {
      if (phase !== 'drying' || state.days >= FIRST_DAY_STORY.droughtDays) return state;
      const days = state.days + 1;
      return { ...state, days, hasDried: days >= FIRST_DAY_STORY.droughtDays };
    }
    case 'continue':
      return ON_THE_THREAD.includes(phase) ? { ...state, phase: 'goal' } : state;
    case 'skip':
      return BEFORE_THE_GOAL.includes(phase) ? { ...state, phase: 'goal' } : state;
    case 'finish':
      return phase === 'goal' ? { ...state, phase: 'leaving' } : state;
    case 'left':
      return phase === 'leaving' ? { ...state, phase: 'done' } : state;
  }
}

/** The sky a moment shows: the story's own hours, then the real hour once back at day one. */
export type StorySky =
  | { readonly kind: 'dawn' }
  /** The day rises during the flood. */
  | { readonly kind: 'sunrise' }
  | { readonly kind: 'day' }
  /** The day sky greying as the garden dries, `share` 0 to 1. */
  | { readonly kind: 'drought'; readonly share: number }
  | { readonly kind: 'now' };

export type StoryLine =
  | { readonly kind: 'day' }
  | { readonly kind: 'hizb'; readonly hizb: number }
  | { readonly kind: 'drought'; readonly days: number };

export interface StoryScene {
  /** The garden, as `previewGardenState` takes it. */
  readonly garden: { readonly hizbCompleted: number; readonly daysWithoutReading: number };
  readonly ground: 'bare' | 'lake' | 'dry-if-thirsty';
  /** The lake comes by spreading from the island (a fade with Reduce Motion). */
  readonly groundSpreads: boolean;
  /** The gold ring: on the basin (where to touch), or none. */
  readonly ring: 'centre' | 'none';
  /** The gold plan of day one (the home's), or none once the water runs (the mockup's). */
  readonly plan: 'day-one' | 'none';
  readonly waterMood: 'calm' | 'running';
  readonly sky: StorySky;
  readonly line: StoryLine;
  /** Translation keys in the `onboarding` namespace; no words while the sheet holds them. */
  readonly words: { readonly title: string | null; readonly text: string | null };
  readonly hint: 'touchEarth' | 'holdThread' | null;
  /** The thread of water at the foot: a plain line, with its knob and marks, or none. */
  readonly thread: 'line' | 'knob' | 'none';
  readonly sheet: boolean;
  readonly canSkip: boolean;
  /**
   * How the garden rests: close, as the validated mockup frames the earth, the water and time
   * (`story`); the home's own framing, the whole island, once back at day one for the goal.
   */
  readonly framing: 'story' | 'island';
}

const DAY_ONE = { hizbCompleted: 0, daysWithoutReading: 0 } as const;

export function storyScene(state: StoryState): StoryScene {
  const { phase, hizb, days } = state;
  const common = {
    groundSpreads: false,
    ring: 'none',
    plan: 'none',
    waterMood: 'running',
    line: { kind: 'day' },
    hint: null,
    thread: 'knob',
    sheet: false,
    canSkip: true,
    framing: 'story',
  } as const;
  switch (phase) {
    case 'earth':
    case 'drop':
      return {
        ...common,
        garden: DAY_ONE,
        ground: 'bare',
        ring: 'centre',
        plan: 'day-one',
        waterMood: 'calm',
        sky: { kind: 'dawn' },
        words: { title: 'pages.bareEarth.title', text: 'pages.bareEarth.text' },
        hint: phase === 'earth' ? 'touchEarth' : null,
        thread: 'line',
      };
    case 'water':
      return {
        ...common,
        garden: DAY_ONE,
        ground: 'bare',
        sky: { kind: 'dawn' },
        words: { title: 'pages.hizb8.title', text: null },
        thread: 'line',
      };
    case 'flood':
      return {
        ...common,
        garden: { hizbCompleted: 1, daysWithoutReading: 0 },
        ground: 'lake',
        groundSpreads: true,
        sky: { kind: 'sunrise' },
        words: { title: 'pages.hizb8.title', text: null },
        thread: 'line',
      };
    case 'lake':
      return {
        ...common,
        garden: { hizbCompleted: 1, daysWithoutReading: 0 },
        ground: 'lake',
        sky: { kind: 'day' },
        words: { title: 'pages.hizb8.title', text: 'firstDay.waterText' },
        hint: 'holdThread',
      };
    case 'growing':
      return {
        ...common,
        garden: { hizbCompleted: hizb, daysWithoutReading: 0 },
        ground: 'lake',
        sky: { kind: 'day' },
        line: { kind: 'hizb', hizb },
        words: { title: 'pages.hizb20.title', text: 'pages.hizb20.text' },
      };
    case 'drying':
      return {
        ...common,
        garden: { hizbCompleted: hizb, daysWithoutReading: days },
        ground: 'dry-if-thirsty',
        sky: { kind: 'drought', share: days / FIRST_DAY_STORY.droughtDays },
        line: days === 0 ? { kind: 'hizb', hizb } : { kind: 'drought', days },
        words: { title: 'pages.drought.title', text: 'pages.revival.title' },
      };
    case 'goal':
    case 'leaving':
    case 'done':
      return {
        ...common,
        garden: DAY_ONE,
        ground: 'bare',
        ring: 'centre',
        plan: 'day-one',
        waterMood: 'calm',
        sky: { kind: 'now' },
        words: { title: null, text: null },
        thread: 'none',
        sheet: phase === 'goal',
        canSkip: false,
        framing: 'island',
      };
  }
}

/** The hizb the thread reads at a share of its length (0 at its start, 1 at its end). */
export function hizbAtShare(share: number): number {
  const clamped = Math.min(1, Math.max(0, share));
  return 1 + Math.round(clamped * (FIRST_DAY_STORY.hizbCount - 1));
}

/** Where a hizb stands on the thread, as a share of its length. */
export function shareOfHizb(hizb: number): number {
  return (clampHizb(hizb) - 1) / (FIRST_DAY_STORY.hizbCount - 1);
}
