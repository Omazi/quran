import type { VerseRef } from '../quran';

import { BASMALA_RECORDING, DOWNLOAD_FREE_SPACE_RESERVE_BYTES, RECITATIONS_FOLDER } from './config';
import { opensWithBasmala } from './listening-queue';
import { recordingFileName } from './recording';
import type { ReciterId } from './reciters';

/**
 * Where a downloaded recording goes, relative to the app's private storage (rule 9):
 * recitations/<reciter>/<SSSAAA>.mp3.
 */
export function recordingPath(reciterId: ReciterId, recording: VerseRef): string {
  return `${RECITATIONS_FOLDER}/${reciterId}/${recordingFileName(recording)}`;
}

/**
 * True only for a file under recitations/ of the private folder `privateRoot`. A path that
 * climbs out with "..", or lies anywhere else, is refused.
 */
export function isPrivateRecordingPath(privateRoot: string, path: string): boolean {
  if (privateRoot === '') return false;
  const root = privateRoot.endsWith('/') ? privateRoot : `${privateRoot}/`;
  const folder = `${root}${RECITATIONS_FOLDER}/`;
  if (!path.startsWith(folder)) return false;
  return !path
    .slice(folder.length)
    .split('/')
    .some((part) => part === '' || part === '.' || part === '..');
}

/** The recordings a surah needs: its basmala (from 1:1) first when it has one, then its verses. */
export function surahRecordings(surah: number, verseCount: number): readonly VerseRef[] {
  const verses = Array.from({ length: verseCount }, (_, index) => ({ surah, verse: index + 1 }));
  return opensWithBasmala(surah) ? [BASMALA_RECORDING, ...verses] : verses;
}

/** A task the downloader holds for the surah: waiting its turn, or running. */
export type DownloadTask = 'queued' | 'running' | null;

export type SurahDownloadStatus =
  | { readonly state: 'absent' }
  | { readonly state: 'queued' }
  | { readonly state: 'downloading'; readonly filesDone: number; readonly filesTotal: number }
  /** Some verses are there but no task runs: it will resume ("reprendra"). */
  | { readonly state: 'interrupted'; readonly filesDone: number; readonly filesTotal: number }
  | { readonly state: 'downloaded' };

/** The state of a surah, read from the files on the phone and the task in progress (rule 9). */
export function surahDownloadStatus(
  needed: readonly VerseRef[],
  presentFiles: ReadonlySet<string>,
  task: DownloadTask,
): SurahDownloadStatus {
  const isPresent = (recording: VerseRef) => presentFiles.has(recordingFileName(recording));
  const filesDone = needed.filter(isPresent).length;
  const filesTotal = needed.length;
  if (task === 'queued') return { state: 'queued' };
  if (task === 'running') return { state: 'downloading', filesDone, filesTotal };
  if (filesDone === filesTotal) return { state: 'downloaded' };
  // The basmala (1:1) may have come with another surah: only the surah's own verses count here.
  const surah = needed[needed.length - 1]?.surah;
  const ownVerseDone = needed.some(
    (recording) => recording.surah === surah && isPresent(recording),
  );
  return ownVerseDone ? { state: 'interrupted', filesDone, filesTotal } : { state: 'absent' };
}

/**
 * The files to erase with a surah: all of its own, and the basmala (1:1) only when no other
 * downloaded surah of the same reciter still needs it.
 */
export function filesToDeleteWithSurah(
  surah: number,
  verseCount: number,
  downloadedSurahs: readonly number[],
): readonly string[] {
  const basmalaName = recordingFileName(BASMALA_RECORDING);
  const othersNeedBasmala = downloadedSurahs.some(
    (other) => other !== surah && (other === BASMALA_RECORDING.surah || opensWithBasmala(other)),
  );
  const names = [...new Set(surahRecordings(surah, verseCount).map(recordingFileName))];
  return othersNeedBasmala ? names.filter((name) => name !== basmalaName) : names;
}

export type Connection = 'wifi' | 'cellular' | 'none' | 'unknown';
export type DownloadPermission = 'allowed' | 'wait-for-wifi' | 'offline';

/** Wi-Fi only by default; an unknown network counts as mobile (rule 10). */
export function downloadPermission(input: {
  readonly wifiOnly: boolean;
  readonly connection: Connection;
}): DownloadPermission {
  if (input.connection === 'none') return 'offline';
  if (input.connection === 'wifi' || !input.wifiOnly) return 'allowed';
  return 'wait-for-wifi';
}

export type PlaybackSource = 'file' | 'stream' | 'unavailable';

/** The downloaded file first, then the stream, otherwise nothing to play (rule 11). */
export function playbackSource(input: {
  readonly isDownloaded: boolean;
  readonly isOnline: boolean;
}): PlaybackSource {
  if (input.isDownloaded) return 'file';
  return input.isOnline ? 'stream' : 'unavailable';
}

/** Whether `bytesNeeded` fit while leaving the reserve free, and what is missing (rule 12). */
export function checkRoomFor(
  bytesNeeded: number,
  availableBytes: number,
): { readonly enough: boolean; readonly missingBytes: number } {
  for (const [what, value] of [
    ['bytes needed', bytesNeeded],
    ['bytes available', availableBytes],
  ] as const) {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new RangeError(`Invalid ${what}: ${value}`);
    }
  }
  const missingBytes = Math.max(
    0,
    bytesNeeded + DOWNLOAD_FREE_SPACE_RESERVE_BYTES - availableBytes,
  );
  return { enough: missingBytes === 0, missingBytes };
}
