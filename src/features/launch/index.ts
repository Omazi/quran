/**
 * « La goutte d'encre » (docs/DECISIONS.md, D76): at every cold start the name of the icon is
 * written in ink on the water, its jim's dot falls as a drop of water, and the ripple opens the
 * water onto the first screen under the sky of the hour. See use-launch.ts and launch-timeline.ts.
 */

export { LaunchOverlay, type LaunchOverlayProps } from './launch-overlay';
export {
  askThreshold,
  isLaunchCovering,
  noteGardenDrawn,
  onLaunchUncovered,
  resetLaunchSession,
} from './launch-session';
export { LAUNCH_SETTINGS } from './launch-timeline';
export { useLaunch, type LaunchState, type UseLaunchOptions } from './use-launch';
export { BrandMark, type BrandMarkProps } from './brand-mark';
