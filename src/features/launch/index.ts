/**
 * « La page enluminée » (docs/DECISIONS.md, D140): at every cold start, on the app's paper, the gold
 * of a medallion settles, the name of the icon is written in ink, its jim's dot falls as a drop of
 * water, and the water drinks the page onto the first screen; the full version at the first
 * opening of the day, the brief one after (D139). See use-launch.ts and launch-timeline.ts.
 */

export { LaunchOverlay, type LaunchOverlayProps } from './launch-overlay';
export {
  askThreshold,
  isLaunchCovering,
  launchArrival,
  noteGardenDrawn,
  onLaunchArrival,
  onLaunchUncovered,
  resetLaunchSession,
  type LaunchArrival,
} from './launch-session';
export { LAUNCH_SETTINGS, easeOut } from './launch-timeline';
export { useLaunch, type LaunchState, type UseLaunchOptions } from './use-launch';
export { BrandMark, type BrandMarkProps } from './brand-mark';
