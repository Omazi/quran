/**
 * The garden on screen (docs/specs/ui-lot1.md, section B; decisions D12, D35, D40): the scene,
 * which shows the garden's picture, the garden in 3D (`GardenView3D`, which turns and zooms, and
 * falls back to the picture), the garden in plain words, and a way to get a garden to show
 * without a reading journal. Everything else in this folder is private.
 */

export { previewGardenState, type GardenPreview } from './garden-preview';
// The first day told by the home plays the first water in place (D150).
export { plantKey, type GrowthSegment } from './growth-motion';
// The garden's portrait on the profile (D133): one still image per evening, its gold glows.
export { GardenPortrait, type GardenPortraitProps, type GardenVariantId } from './garden-portrait';
export { PORTRAIT_ASPECT_RATIO } from './portrait/portrait-state';
export { baseAsset, riseAsset, waterAsset } from './garden-images';
export { GARDEN_PICTURE_PIXELS } from './garden-images.generated';
// The names of the pictures that show a garden, for what draws it outside the app (the widgets).
export {
  baseName,
  firstWaterPage,
  gardenStage,
  groundShownOf,
  hasStage,
  waterName,
  type GardenImageNames,
  type GardenStage,
} from './garden-picture';
export {
  GARDEN_PICTURE_ASPECT_RATIO,
  GARDEN_STEP_COUNT,
  HIZB_TONE,
  WATER_SYMBOLS,
  WATER_TONES,
} from './config';
export {
  GardenElementsSection,
  GardenStateSection,
  GardenWaterRow,
  type GardenReadoutProps,
} from './garden-readout';
export {
  LEVEL_1_ART,
  modelOnlyGardenArt,
  packedGardenArt,
  type GardenArt,
  type GardenImageSource,
  type GardenSpriteArt,
  type PackedGarden,
} from './garden-art';
export {
  GardenScene,
  type GardenSceneProps,
  type GardenSceneSize,
  type GardenSceneTint,
} from './garden-scene';
export {
  GardenView3D,
  type GardenHintPlacement,
  type GardenView3DProps,
} from './garden3d/garden-view-3d';
export { type GardenControls, type LivingGarden } from './garden3d/garden-view-3d';
export type { GrowthRingLook } from './garden3d/life-three';
export type { GroundKind, GroundShown, GrowthRingPlace, WaterMood } from './garden3d/garden-three';
export type { PortraitThirst } from './portrait/portrait-state';
export { earthPlanShown } from './garden3d/earth-plan';
// CHECK BUILD (D153, D155, D164): the line the screen check writes of the ground at its photographs,
// and the guard of the camera's hair (`screen-check/hair-guard.ts`, imported by the check's own code
// only, so that a published bundle does not hold it).
export {
  GROUND_CHECK_HANDLE,
  groundDiagnosisLine,
  type GroundCheckRequest,
  type FirstFrameHold,
  type GroundDiagnosis,
} from './garden3d/ground-check';
export { FIRST_WATER } from './garden3d/first-water';
export {
  type GardenAnchorListener,
  type GardenAnchors,
  type GlideDropListener,
  type GrowthMoment,
} from './garden3d/garden-surface';
export { type ProjectedPoint } from './garden3d/project-point';
export { GARDEN_HOLD, type GardenHold, type GardenPull } from './garden3d/use-garden-gestures';
export {
  homeFramingFor,
  islandPictureWidth,
  type StageFraming,
  type StageRoom,
} from './garden3d/stage-frame';
export { SkyLights, type SkyLightsProps } from './sky/sky-lights';
export {
  SKY_BODIES,
  loweredSunY,
  skyBodiesOf,
  type MoonBody,
  type SkyBodiesOptions,
  type SunBody,
} from './sky/sky-bodies';
export {
  chromeAppearanceOf,
  hourOfDay,
  mixHex,
  MOCKUP_DAY,
  relativeLuminance,
  skyForAppearance,
  skyInDrought,
  skyHourAt,
  skyPhaseAt,
  skyStateAt,
  type Appearance,
  type SkyPhase,
  type SkyState,
  type SkyTheme,
} from './sky/sky-state';
export {
  LIFE,
  dayLifeOpacity,
  fireflyOpacity,
  gardenLifeOf,
  type GardenLife,
  type LifeConditions,
} from './living/life-rules';
