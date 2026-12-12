/**
 * « On descend dans le jardin » (docs/DECISIONS.md, D149): at the day's first opening the app
 * opens in the mist over the person's own garden; the name is written in gold in the cloud, its
 * jim's dot becomes a drop, the clouds open, and the camera comes down with the drop to the
 * fountain of the garden at rest. At every other opening of that day: the home at once. See
 * use-entrance.ts and entrance-timeline.ts.
 */

export { EntranceOverlay, type EntranceOverlayProps } from './entrance-overlay';
export {
  isLaunchCovering,
  launchArrival,
  onLaunchArrival,
  onLaunchUncovered,
  publishLaunchLanding,
  resetLaunchSession,
  type LaunchArrival,
  type LaunchLanding,
  type WindowPoint,
} from './launch-session';
export { useEntrance, type EntranceState, type UseEntranceOptions } from './use-entrance';
export { BrandMark, type BrandMarkProps } from './brand-mark';
// The drop of light, its trail and its splash: the entrance's, shared with the first day (D150).
export { DropPicture, SplashRings, TrailPicture } from './entrance-water';
