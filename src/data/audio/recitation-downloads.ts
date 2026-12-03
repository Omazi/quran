import {
  RECITATIONS_FOLDER,
  checkRoomFor,
  downloadPermission,
  filesToDeleteWithSurah,
  isPrivateRecordingPath,
  recordingPath,
  recordingUrl,
  surahDownloadStatus,
  surahRecordings,
  type Connection,
  type DownloadTask,
  type Reciter,
  type ReciterId,
  type SurahDownloadStatus,
} from '@/domain/audio';
import type { VerseRef } from '@/domain/quran';

/**
 * The app's private storage, as the downloads use it (rule 9). Paths are relative to
 * `privateRoot`; a test gives a memory, the phone gives expo-file-system
 * (`device-recitation-files.ts`).
 */
export interface RecitationFilesPort {
  /** The `file://` address of the private folder (the app's documents), with a final "/". */
  readonly privateRoot: string;
  exists(path: string): boolean;
  /** Fetches `url` into `path`; the file only exists once it is complete. */
  download(url: string, path: string): Promise<void>;
  /** Deletes a file, or a folder and all it holds; nothing when absent. */
  remove(path: string): void;
  /** Names of the complete files directly in `folder`. */
  listNames(folder: string): readonly string[];
  availableBytes(): number;
  uriOf(path: string): string;
}

export interface DownloadSurahInput {
  readonly reciter: Reciter;
  readonly surah: number;
  readonly verseCount: number;
  readonly wifiOnly: boolean;
  readonly connection: Connection;
  /** What the surah is expected to weigh, when the caller knows it (0 checks the reserve only). */
  readonly estimatedBytes?: number;
  readonly signal?: AbortSignal;
  readonly onProgress?: (filesDone: number, filesTotal: number) => void;
}

export type DownloadResult =
  | { readonly kind: 'done' }
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'wait-for-wifi' }
  | { readonly kind: 'offline' }
  | { readonly kind: 'no-room'; readonly missingBytes: number }
  | { readonly kind: 'failed'; readonly message: string };

const reciterFolder = (reciterId: ReciterId) => `${RECITATIONS_FOLDER}/${reciterId}`;

/** Downloads asked for by the person, in the private storage only, and their erasing. */
export function createRecitationDownloads(port: RecitationFilesPort) {
  function assertPrivate(path: string): void {
    if (!isPrivateRecordingPath(port.privateRoot, port.uriOf(path))) {
      throw new Error(`Refused: ${path} is not in the app's private storage of recordings`);
    }
  }

  function presentFiles(reciterId: ReciterId): ReadonlySet<string> {
    return new Set(port.listNames(reciterFolder(reciterId)));
  }

  async function downloadSurah(input: DownloadSurahInput): Promise<DownloadResult> {
    const { reciter, surah, verseCount, signal, onProgress } = input;
    // Before anything else, so that a reciter to confirm is a defect even offline.
    const needed = surahRecordings(surah, verseCount).map((recording) => ({
      url: recordingUrl(reciter, recording),
      path: recordingPath(reciter.id, recording),
    }));

    const permission = downloadPermission(input);
    if (permission !== 'allowed') return { kind: permission };
    const room = checkRoomFor(input.estimatedBytes ?? 0, port.availableBytes());
    if (!room.enough) return { kind: 'no-room', missingBytes: room.missingBytes };

    const total = needed.length;
    let done = needed.filter(({ path }) => port.exists(path)).length;
    onProgress?.(done, total);
    for (const { url, path } of needed) {
      if (port.exists(path)) continue;
      if (signal?.aborted) return { kind: 'cancelled' };
      assertPrivate(path);
      try {
        await port.download(url, path);
      } catch (error) {
        return { kind: 'failed', message: error instanceof Error ? error.message : String(error) };
      }
      done += 1;
      onProgress?.(done, total);
    }
    return signal?.aborted && done < total ? { kind: 'cancelled' } : { kind: 'done' };
  }

  return {
    downloadSurah,

    status(
      reciterId: ReciterId,
      surah: number,
      verseCount: number,
      task: DownloadTask,
    ): SurahDownloadStatus {
      return surahDownloadStatus(surahRecordings(surah, verseCount), presentFiles(reciterId), task);
    },

    /** The downloaded file of a recording, or null: then it is streamed (rule 11). */
    localUri(reciterId: ReciterId, recording: VerseRef): string | null {
      const path = recordingPath(reciterId, recording);
      return port.exists(path) ? port.uriOf(path) : null;
    },

    deleteSurah(
      reciterId: ReciterId,
      surah: number,
      verseCount: number,
      downloadedSurahs: readonly number[],
    ): void {
      for (const name of filesToDeleteWithSurah(surah, verseCount, downloadedSurahs)) {
        const path = `${reciterFolder(reciterId)}/${name}`;
        assertPrivate(path);
        port.remove(path);
      }
    },

    deleteReciter(reciterId: ReciterId): void {
      port.remove(reciterFolder(reciterId));
    },

    deleteAll(): void {
      port.remove(RECITATIONS_FOLDER);
    },
  };
}

export type RecitationDownloads = ReturnType<typeof createRecitationDownloads>;
