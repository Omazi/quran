/**
 * Levels, gardens and badges on screen (D46): the badge, the level chip, the badge shelf, the
 * current garden card, "Montrer mon niveau", "Mes jardins", the khatma celebration and a friend's
 * level. The rules are in `@/domain/levels`; the art of each style in `garden-style-art.ts`, loaded
 * by `useGardenArt`.
 */
export { BadgeShelf, type BadgeShelfProps } from './badge-shelf';
export { FriendLevelSection, type FriendLevelSectionProps } from './friend-level-section';
export { GARDEN_STYLE_ART, packLevelOf } from './garden-style-art';
export { GardenThumb } from './garden-thumb';
// The skies of the seven gardens, for the profile's band « Tes jardins » (D134).
export { CARD_GRADIENT, cardSkyOf, GARDEN_HOURS, type CardSky } from './garden-cards';
export { GardenWaiting, type GardenWaitingProps } from './garden-waiting';
export {
  FETCH_NEXT_GARDEN_FROM_HIZB,
  levelsToFetchAhead,
  usePrefetchGardens,
} from './prefetch-gardens';
export { useGardenArt, type GardenArtLoaders, type StyleArt } from './use-garden-art';
export {
  badgeParam,
  celebrationOf,
  currentGardenOf,
  friendGardenView,
  friendShelf,
  ownGardenView,
  ownShelf,
  parseBadgeParam,
  type BadgeView,
  type Celebration,
  type FriendShelf,
  type GardenView,
  type GardenViewBadge,
} from './gardens-model';
export { GardenViewerScreen, type GardenViewerScreenProps } from './garden-viewer-screen';
export { KhatmaBadge, type KhatmaBadgeProps } from './khatma-badge';
export {
  KhatmaCelebrationScreen,
  type KhatmaCelebrationScreenProps,
} from './khatma-celebration-screen';
export { LevelChip, type LevelChipProps } from './level-chip';
export { MyGardensScreen, type MyGardensScreenProps } from './my-gardens-screen';
export { ShowLevelCard, type ShowLevelCardProps } from './show-level-card';
export {
  CELEBRATION_PATH,
  mayCelebrateOver,
  useKhatmaCelebration,
  type KhatmaCelebrationDependencies,
} from './use-khatma-celebration';
export { useBadgeShare, type BadgeShare, type BadgeShareOptions } from './share';
export { useProgression } from './use-progression';
