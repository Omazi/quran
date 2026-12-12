/**
 * The home screen, the "Jardin" tab (docs/specs/ui-lot1.md, section B): the screen, which shows a
 * model, the pure function that builds the model, and the hook that wires the two to the data.
 * Everything else in this folder is private.
 */

export { newArrival, type Arrival } from './arrival';
export {
  buildHomeModel,
  gardenSourceOf,
  type HomeActions,
  type HomeCompletedKhatma,
  type HomeDrought,
  type HomeHizb,
  type HomeLayout,
  type HomeWaterRun,
  type HomeModel,
  type HomeModelInput,
  type HomeNotice,
  type HomeReading,
  type HomeReadyModel,
  type HomeSettings,
  type HomeSource,
  type HomeUnavailableModel,
} from './home-model';
export { HomeScreen, type HomeScreenProps } from './home-screen';
export {
  PASSAGE_VIA,
  PassageEntrance,
  passageScreenOptions,
  type PassageEntranceProps,
} from './transitions/passage-entrance';
export {
  buildHomeModelOrUnavailable,
  useHomeModel,
  type HomeModelDependencies,
  type HomeModelResult,
} from './use-home-model';
export { deviceLocalDate, useToday, type Clock } from './use-today';
export { resumePlaceOf, type ResumePlace } from './resume-place';
export { useHomeScreen, type HomeScreenData } from './use-home-screen';
export type { NeighbourGarden, NeighbourGardens } from './neighbours';
export {
  AccountInvitation,
  isAccountInvitationEnabled,
  readAccountInvitationFlag,
  type AccountInvitationProps,
} from './account-invitation';

// The sky of the hour, for what floats over the garden from elsewhere (the account flow).
export { chromeOf, useSkyChrome, type SkyChrome } from './use-sky-chrome';
// The first day told by the home itself (D150): what a story gives the home to show.
export type { HomeStory } from './home-story';
// While the home garden is contemplated, the tabs layout hides the system's tab bar (v3).
export { useIsContemplating } from './contemplation';
export { useLaunchHidesTabBar } from './use-launch-words';
// Where the sun and the moon stand, and how the words over the sky stay readable: the profile's
// head follows the same rule (D137).
export { HOME_SKY_BODY } from './config';
export { homeSkyBodyCentre, type ScreenBox } from './sky-place';
export {
  contrastRatio,
  LARGE_TEXT_CONTRAST,
  moonLightOver,
  sunLightOver,
  TEXT_CONTRAST,
  veilOpacityFor,
  type Ink,
} from './sky-contrast';
