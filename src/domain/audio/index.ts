/**
 * Public API of listening to a reciter: the reciters, the queue, the repetition, the word being
 * recited and the rules of downloads. Pure: the caller gives the verse counts, the time and the
 * state of the phone. See docs/specs/recitations.md and ./README.md.
 */
export {
  DOWNLOAD_DEFAULTS,
  DOWNLOAD_FREE_SPACE_RESERVE_BYTES,
  EVERYAYAH_BASE_URL,
  EVERYAYAH_SITE_URL,
  LISTENING_DEFAULTS,
  PLAYBACK_SPEEDS,
  RECITATIONS_FOLDER,
  REPEAT_CHOICES,
  SAY_BACK_DEFAULT,
  STOP_CHOICES,
} from './config';
export {
  assertPlaybackSpeed,
  isPlaybackSpeed,
  isStopChoice,
  listeningRange,
} from './listening-range';
export type { ListeningPlaces, PlaybackSpeed, StopChoice } from './listening-range';
export {
  checkRoomFor,
  downloadPermission,
  filesToDeleteWithSurah,
  isPrivateRecordingPath,
  playbackSource,
  recordingPath,
  surahDownloadStatus,
  surahRecordings,
} from './downloads';
export type {
  Connection,
  DownloadPermission,
  DownloadTask,
  PlaybackSource,
  SurahDownloadStatus,
} from './downloads';
export {
  buildListeningQueue,
  nextItemIndex,
  opensWithBasmala,
  previousVerseIndex,
  startIndexFor,
} from './listening-queue';
export type { ListeningItem } from './listening-queue';
export { recordingFileName } from './recording';
export type { VerseCounts } from './recording';
export {
  RETAINED_RECITERS,
  isReciterReady,
  readyReciters,
  recitationCredit,
  reciterById,
  recordingUrl,
} from './reciters';
export type { RecitationCredit, Reciter, ReciterId } from './reciters';
export {
  createRepeatPlan,
  estimateRepeatDurationMs,
  firstRepeatStep,
  nextRepeatStep,
  sayBackSilenceMs,
  summarizeRepeatPlan,
} from './repeat-plan';
export type { Passes, RepeatPlan, RepeatSettings, RepeatStep, RepeatSummary } from './repeat-plan';
export { shownWordsOf } from './word-alignment';
export type { ShownWords, WordAlignment, WordDifference } from './word-alignment';
export { shownWordLooks } from './word-looks';
export type { FollowedWordLook } from './word-looks';
export { followAt, parseSurahTimings, verseLengthMs } from './word-timings';
export type {
  FollowInput,
  FollowLight,
  SurahTimings,
  TimedWords,
  TimedWordsAt,
  TimingFileExpectation,
} from './word-timings';
