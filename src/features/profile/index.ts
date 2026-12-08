/**
 * The profile tab, « La semaine au jardin » (D134): the person's garden and what their period grew,
 * its canal of days, the hasanat and the facts (docs/specs/stats.md, section 3), « Tes jardins »,
 * the button that opens the settings page, and the recording of the time spent in the app and in
 * the reader (D37).
 */

export { ProfileScreen, type ProfileActions, type ProfileScreenProps } from './profile-screen';
export { useProfileGarden, type ProfileGardenDependencies } from './use-profile-garden';
export {
  buildProfileStats,
  STATS_PERIODS,
  type ChartBar,
  type KhatmaSummary,
  type ProfileStats,
  type StatsChart,
} from './stats-model';
export { profileHeldDayAsked } from './check-clock';
export {
  useProfileStats,
  type ProfileStatsActions,
  type ProfileStatsDependencies,
  type ProfileStatsModel,
} from './use-profile-stats';
export {
  getPageStatsTable,
  loadPageStatsTable,
  usePageStatsTable,
  type PageStatsTableState,
} from './page-stats-table';
export {
  createForegroundTimeRecorder,
  type ForegroundTimeRecorder,
  type ForegroundTimeRecorderOptions,
} from './foreground-time';
export {
  useForegroundTimeRecording,
  type ForegroundTimeClocks,
} from './use-foreground-time-recording';
export { useReaderPresence } from './use-reader-presence';
export { useOwnGardenView } from './use-own-garden-view';
