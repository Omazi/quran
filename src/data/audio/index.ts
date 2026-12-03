/**
 * Listening to a reciter, on the phone (D102, docs/specs/recitations.md): the embedded word
 * timings, the downloads in the private storage, the session that plays a queue or a repetition,
 * and the expo-audio player. Behind the flag `recitations`, closed: nothing is wired to a screen.
 */
export { deviceRecitationFiles } from './device-recitation-files';
export { createExpoRecitationPlayer } from './expo-recitation-player';
export type { ExpoAudioForRecitations } from './expo-recitation-player';
export { createListeningSession, systemSilenceTimer } from './listening-session';
export type {
  ListeningSession,
  ListeningSessionOptions,
  PlayerStatus,
  RecitationPlayerPort,
  SessionState,
  SilenceTimer,
} from './listening-session';
export { createRecitationDownloads } from './recitation-downloads';
export type {
  DownloadResult,
  DownloadSurahInput,
  RecitationDownloads,
  RecitationFilesPort,
} from './recitation-downloads';
export { isRecitationsEnabled, readRecitationsFlag } from './recitations-flag';
export { loadSurahTimings } from './word-timings-source';
