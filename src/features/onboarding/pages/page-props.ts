import type { SharedValue } from 'react-native-reanimated';

import type { OnboardingPage } from '../pages';
import type { StageLayout } from '../stage-layout';
import type { FirstDrop } from '../use-first-drop';
import type { OnboardingActions, OnboardingModel } from '../use-onboarding';

/** What each page receives: itself, where the pager is, the layout, the flow's model. */
export interface PageProps {
  readonly page: OnboardingPage;
  readonly index: number;
  readonly position: SharedValue<number>;
  readonly layout: StageLayout;
  readonly reducedMotion: boolean;
  readonly introMs: SharedValue<number>;
  /** The first drop: when it plays, the first page's words arrive by it (first-drop.ts). */
  readonly firstDrop: FirstDrop;
  /** The scene of the page in words, for screen readers. */
  readonly sceneLabel: string;
  /** How many pages, from the first, stand under a sky of the day (story-skies.ts). */
  readonly daySkyPages: number;
  /** How visible the drop of page 3 is (D113): the line « Touche ton jardin » follows it. */
  readonly dropShown: SharedValue<number>;
  readonly model: OnboardingModel;
  readonly actions: OnboardingActions;
  /** A settings panel's measured height: the page's layout keeps it on screen. */
  readonly onPanelHeight?: (kind: 'goal' | 'reminders' | 'setup', height: number) => void;
  /** The room of the garden of « Lire pour un défunt », measured: the overlay draws it there. */
  readonly onMemorialGarden?: (box: GardenBox) => void;
}

/** A box on the screen, in points. */
export interface GardenBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}
