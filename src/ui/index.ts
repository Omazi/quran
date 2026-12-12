/**
 * Public API of the design system. Features import from here only.
 * Colour values are deliberately absent: a colour is obtained with `useColors()` or by passing a
 * role name to a component.
 */

export { AppText, type AppTextProps, type TextAlignment } from './components/app-text';
export {
  confirmAction,
  type ConfirmAction,
  type ConfirmActionOptions,
} from './components/confirm-action';
export { Placeholder, type PlaceholderProps } from './components/placeholder';
export {
  NotificationPreview,
  type NotificationPreviewProps,
} from './components/notification-preview';
export {
  SurahNameCartouche,
  type SurahNameCartoucheProps,
} from './components/surah-name-cartouche';
export { QrCode, qrCodeModules, type QrCodeProps } from './components/qr-code';
export { ReaderSearchField, type ReaderSearchFieldProps } from './components/reader-search-field';
export { QuranText, type QuranTextProps, type QuranTextRun } from './components/quran-text';
export {
  CommentaryBlock,
  VerseFrame,
  type CommentaryBlockProps,
  type CommentaryCreditLine,
  type CommentaryParagraph,
} from './components/verse-frame';
export { Screen, type ScreenBackground, type ScreenProps } from './components/screen';
export { EdgeVeil, type EdgeVeilProps } from './components/edge-veil';
export { useHighContrast, useReducedMotion, useReducedTransparency } from './device-settings';
export { GlassSurface, type GlassSurfaceProps } from './components/glass-surface';
export { WaterButton, waterLevel, type WaterButtonProps } from './components/water-button';
export {
  ScrollEdgeVeil,
  SkyGradient,
  type ScrollEdgeVeilProps,
  type SkyGradientProps,
} from './components/sky-gradient';
export { StorySunLight, type StorySunLightProps } from './components/story-sun';
export { useSafeInsets } from './safe-insets';
export {
  barInkOf,
  tabBarColorSchemeOf,
  useStatusBarStyle,
  useStatusBarStyleOf,
  type StatusBarStyle,
  type StatusBarSurface,
  type TabBarColorScheme,
} from './status-bar-style';
export { listeningOpacity, listeningShape, useUpcomingInk } from './listening-tokens';
export {
  fractionText,
  getWritingDirection,
  isolateLtr,
  isolateName,
  ltrFigure,
  ltrFiguresRow,
  type WritingDirection,
} from './direction';
export { appFonts, simpleScriptFont } from './fonts';
export {
  amiriBoldInkMetrics,
  amiriBoldRoomStyle,
  bandCentredLine,
  centredLine,
  basmalaInkMetrics,
  gapBelowInk,
  inkLine,
  inkMetrics,
  inkRoom,
  inkRoomStyle,
  PHONETIC_GAP,
  type CentredLine,
  type InkLine,
  type InkMetrics,
} from './ink-centre';
export { useLatinGapBelowQuran, useQuranInkRoom } from './use-ink-room';
export { ARABIC_INK_OFFSET_EM, opticalShift, type OpticalFont } from './optical';
export { quranDisplayText, quranVerseMark } from './quran-display';
// The text styles and field behaviours the Proches tab's own text field is built from.
export { textStyles } from './tokens';
export { TEXT_FIELD_BEHAVIOURS } from './native/text-field-kinds';
export * from './native';
export {
  BarChart,
  niceAxisTop,
  type BarChartBar,
  type BarChartProps,
} from './components/bar-chart';
export {
  avatarColorCount,
  chart,
  emphasisWeight,
  fadedColor,
  fontFamily,
  launchColors,
  launchMarkWidth,
  layout,
  memorialShapes,
  friendShapes,
  memorialSkies,
  type MemorialMood,
  storySkies,
  introNightSkies,
  togetherSky,
  storySuns,
  accountDawnShapes,
  storySunShape,
  type StorySun,
  type StorySunName,
  STORY_SKY_STOPS,
  firstNight,
  firstDropShapes,
  type StorySky,
  type StorySkyName,
  pieceSizes,
  profileColors,
  profileShapes,
  MINIMUM_FONT_SIZE,
  radius,
  readerShapes,
  verseSheetShapes,
  recitationShapes,
  shareCardShape,
  gardenShareShape,
  spacing,
  stateOpacity,
  storyMotion,
  motion,
  springConfig,
  colorRoles,
  onNightSkyColors,
  onDeepColors,
  RADII,
  type ColorRoleName,
  type MotionCurveName,
  type MotionSpringName,
  voiceStoryLayout,
  notificationShapes,
  voiceStoryDetails,
  introV2Shapes,
  voiceStoryShadows,
  droughtLeafColors,
  gardenUnderGlass,
  glassVeilMinimum,
  glassTones,
  scrollEdgeShade,
  scrollEdgeVeilSolid,
  skyFadeLength,
  type GlassTone,
  type BackdropName,
  type PaletteRole,
  quranTextStyles,
  type QuranTextStyleName,
  type AppColorRole,
  type ColorRole,
  type IconColorRole,
  type SpacingToken,
  type SystemColorRole,
  type TextColorRole,
  type TextStyleName,
} from './tokens';
export {
  AppearanceScope,
  useAppearance,
  useBackdropGradient,
  useColors,
  useColorValues,
  colorValuesFor,
  useElevation,
  type AppearanceScopeProps,
  type Colors,
  type ColorValues,
} from './use-colors';
export { StarPattern, type StarPatternProps } from './components/star-pattern';
export { StarMark, type StarMarkProps } from './components/star-mark';
export {
  slotAt,
  WaterCanal,
  waterHalfWidths,
  type CanalSlot,
  type WaterCanalProps,
} from './components/water-canal';
export { ReciterSeal, starPolygonPath, type ReciterSealProps } from './components/reciter-seal';
export { reciterSealArtworkSvg } from './reciter-seal-artwork';
export { GoogleMark, type GoogleMarkProps } from './components/google-mark';
export {
  FieldMessage,
  GlassField,
  GlassFieldGroup,
  GlassInlineField,
  type GlassFieldKind,
  type GlassFieldMessage,
  type GlassFieldProps,
  type GlassInlineFieldProps,
} from './components/glass-field';
export { GlassSheetPanel, type GlassSheetPanelProps } from './components/glass-sheet-panel';
export {
  GlassBackButton,
  GlassCloseButton,
  GlassRoundButton,
  type GlassRoundButtonProps,
  GlassChip,
  GlassNotice,
  StrengthMeter,
  type StrengthLevel,
} from './components/glass-controls';
export {
  SwipePager,
  type PageMotion,
  type PagerAxis,
  type PagerDrive,
  type PagerRelease,
  type SettleSpring,
  type SwipePagerProps,
} from './components/swipe-pager';
export {
  PROJECTED_PAGING,
  SWIPE_PAGING,
  crossfade,
  stageLayerOpacity,
  swapOpacity,
} from './components/swipe-paging';
export { installFrameGuard, noteWorkletError, type WorkletErrorSink } from './worklet-guard';
export {
  ActionButton,
  type ActionButtonProps,
  type ActionButtonView,
  type ActionButtonVariant,
} from './components/action-button';
export { AmiriBoldText, type AmiriBoldTextProps } from './components/amiri-bold-text';
export { ArabicDisplayText, type ArabicDisplayTextProps } from './components/arabic-display-text';
export { Avatar, type AvatarProps } from './components/avatar';
export { Card, type CardProps, type CardTone } from './components/card';
export { ExampleChip, type ExampleChipProps } from './components/example-chip';
export { GradientBackdrop, type GradientBackdropProps } from './components/gradient-backdrop';
export { IconTile, type IconTileProps, type IconTileTone } from './components/icon-tile';
export { Pill, type PillProps } from './components/pill';
export { ProgressRing, type ProgressRingProps } from './components/progress-ring';
export { SectionHeader, type SectionHeaderProps } from './components/section-header';
export {
  ShortcutTile,
  type ShortcutTileProps,
  type ShortcutTone,
} from './components/shortcut-tile';
export { pushedPageOptions } from './pushed-page-options';
export { PartsRing, type PartsRingProps, type RingPart } from './components/parts-ring';
export { PartTile, type PartTileProps, type TileReader } from './components/part-tile';
export {
  PathThread,
  type PathThreadLine,
  type PathThreadNode,
  type PathThreadProps,
} from './components/path-thread';
export {
  ProgressThread,
  threadShapeOf,
  type ProgressThreadProps,
  type ThreadShape,
  type ThreadValue,
} from './components/progress-thread';
// « La page enluminée » (D140): the launch's own block of tokens.
export { entranceLook } from './tokens';
export { firstDayShapes } from './tokens';
export {
  ContentState,
  type ContentStateAction,
  type ContentStateKind,
  type ContentStateProps,
} from './components/content-state';
