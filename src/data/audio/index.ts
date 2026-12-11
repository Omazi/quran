/**
 * Listening to a reciter, on the phone (D102, docs/specs/recitations.md): the embedded word
 * timings, the downloads in the private storage, the session that plays a queue or a repetition,
 * the expo-audio player, its lock screen and its audio session. Behind the flag `recitations`.
 */
export { deviceRecitationFiles } from './device-recitation-files';
export { RECITATION_STALL_MS, createExpoRecitationPlayer } from './expo-recitation-player';
export type {
  ExpoAudioForRecitations,
  ExpoRecitationPlayer,
  ExpoRecitationPlayerOptions,
  NowPlaying,
} from './expo-recitation-player';
export {
  INTERFACE_AUDIO_MODE,
  RECITATION_AUDIO_MODE,
  createRecitationAudioSession,
} from './recitation-audio-session';
export type { RecitationAudioSession } from './recitation-audio-session';
export { recitationSilenceUri, sealArtworkUri } from './recitation-assets';
export { createListeningSession, systemSilenceTimer } from './listening-session';
export type {
  ListeningSession,
  ListeningSessionOptions,
  PlayerStatus,
  RecitationPlayerPort,
  SessionState,
  SilenceTimer,
  TrackNeighbours,
  UpcomingTrack,
} from './listening-session';
export { createRecitationDownloads } from './recitation-downloads';
export type {
  DownloadResult,
  DownloadSurahInput,
  RecitationDownloads,
  RecitationFilesPort,
} from './recitation-downloads';
export { isRecitationsEnabled, readRecitationsFlag } from './recitations-flag';
export { shownWordCut, verseWordCuts } from './timed-words';
export type { VerseWordCuts } from './timed-words';
export { loadSurahTimings } from './word-timings-source';
