import type { SharedValue } from 'react-native-reanimated';

import type { OnboardingPage } from '../pages';
import type { StageLayout } from '../stage-layout';
import type { StoryMarks } from '../story-math';
import type { StageEngine } from '../use-stage-engine';

/** What every piece of the stage receives: where the pages are, the engine, the layout. */
export interface StageProps {
  /**
   * What the stage has become, in pages of its story: the scene, which walks to the page chosen on
   * its own clock and never follows the finger (story-clock.ts). The garden's growth, its drought,
   * the returning water, the captions' count and the voice read it.
   */
  readonly position: SharedValue<number>;
  /**
   * Where the pages are under the finger, in pages of the story (story-track.ts): what slides or
   * fades with a page reads it (the sky, the garden's presence and camera, each demonstration).
   */
  readonly linked: SharedValue<number>;
  /** The pager's own position, in its pages: the parallax of the world's layers. */
  readonly pager: SharedValue<number>;
  /**
   * How much the scene's own pieces show (the garden's pictures, its caption, the thread, the
   * recited line): 1, but for the instant the scene is set on a far page's state without walking
   * through the pages flicked past (story-clock.ts, `stepScene`).
   */
  readonly veil: SharedValue<number>;
  readonly engine: StageEngine;
  readonly layout: StageLayout;
  readonly pages: readonly OnboardingPage[];
  readonly marks: StoryMarks;
  /** The page the pager rests on: what is mounted around it. */
  readonly pageIndex: number;
  readonly reducedMotion: boolean;
}

/** True when a page is within `distance` pages of the one the pager rests on. */
export function isNear(pageIndex: number, page: number, distance = 1): boolean {
  return Math.abs(pageIndex - page) <= distance;
}
