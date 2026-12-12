/**
 * A story told by the home itself (D150): the first day's introduction is the home screen, at its
 * own framing, whose garden, sky, words and foot are told by someone else for a while. The home
 * knows nothing of that story: it shows what this says, in place of what its model says, and
 * gives the teller its garden's controls. When the story ends, the home is already there.
 */

import type { ReactNode } from 'react';

import type { GardenState } from '@/domain/garden';
import type {
  GardenAnchorListener,
  GardenControls,
  GroundShown,
  GrowthRingPlace,
  StageFraming,
  WaterMood,
} from '@/features/garden';

import type { SkyChrome } from './use-sky-chrome';

export interface HomeStory {
  /** The sky the story is told under, and the glass over it. */
  readonly chrome: SkyChrome;
  /** The garden shown at rest (a moment of the thread is shown through `previewStage`). */
  readonly garden: GardenState;
  readonly ground: GroundShown;
  /** How the garden rests while the story is told (D150: the mockup's own framing). */
  readonly framing: StageFraming;
  readonly plan: readonly boolean[] | null;
  readonly ring: { readonly shows: boolean; readonly place: GrowthRingPlace };
  readonly waterMood: WaterMood;
  /** What VoiceOver says of the garden. */
  readonly sceneLabel: string;
  readonly header: {
    /** The line above the title (« Jour 1 », « Hizb 40 », « 14 jours sans lecture »). */
    readonly line: ReactNode;
    /** At the end of the line, in place of the streak (« Passer »). */
    readonly trailing: ReactNode;
    readonly title: string | null;
    readonly subtitle: string | null;
  };
  /** In place of the day's panel: the story's gesture. */
  readonly foot: ReactNode;
  /** Over everything (the drop, the goal's sheet). */
  readonly overlay: ReactNode;
  /** The garden's room ends here when something rises over the foot (the sheet), in points. */
  readonly roomBottom: number | null;
  /** A touch on the garden (« Touche la terre. »), or none. */
  readonly onGardenTouch: (() => void) | null;
  /** The garden's controls, as the home gets them. */
  readonly onControls: (controls: GardenControls | null) => void;
  /** Where the basin stands on the screen. */
  readonly onAnchors: GardenAnchorListener;
  /**
   * The entrance of the day's first opening comes down onto this garden now (D149's
   * `publishLaunchLanding`, through the home garden itself): the first moment of the first day
   * is the home's own garden, on the story's dawn, so it lands there; later moments do not.
   */
  readonly landsLaunch: boolean;
  /** The story is at rest at its moment (the iOS check photographs it then). */
  readonly isAtRest: boolean;
}
