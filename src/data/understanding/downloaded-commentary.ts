import { IBN_KATHIR_RELEASE_SHA256 } from './ibn-kathir-release';
import { sha256Hex } from './sha256';

/**
 * The editions too large to ship inside the app, downloaded a surah at a time at its first
 * opening and kept on the phone for reading offline (owner, 3 December 2026, D99 « Données du
 * 3 décembre »). Ibn Kathir weighs 19.4 MB for the 114 surahs (Al-Baqara alone 2.4 MB) since the
 * editor's notes were taken out (data v2, D135); 24.8 MB before.
 */
export interface DownloadedEdition {
  readonly id: string;
  /** The version of the published files, shown as a bundled edition's version would be. */
  readonly version: string | null;
  /** Where the file of a surah is published. */
  readonly urlOf: (surah: number) => string;
  /** The SHA-256 the app expects for each surah's file (index 0 is surah 1). */
  readonly sha256: readonly string[];
}

// Data v2 since 8 December 2026 (D135): the same text without the notes of the modern editor
// (D130). A phone that kept files of data v1 goes on reading them: a kept file is not hashed again,
// and the notes are taken out when a file is read, whichever release it came from.
export const IBN_KATHIR_RELEASE_URL =
  'https://github.com/Omazi/quran/releases/download/data-ibn-kathir-ar-v2';

export const DOWNLOADED_EDITIONS: readonly DownloadedEdition[] = [
  {
    id: 'ibn-kathir-ar',
    version: null,
    urlOf: (surah) => `${IBN_KATHIR_RELEASE_URL}/${String(surah).padStart(3, '0')}.json`,
    sha256: IBN_KATHIR_RELEASE_SHA256,
  },
];

/** The files on the phone, in the app's private storage (paths relative to its root). */
export interface CommentaryFilesPort {
  exists(path: string): boolean;
  /** The text of a file. */
  readText(path: string): Promise<string>;
  /** Downloads to `path`, replacing any file there; throws on any failure. */
  download(url: string, path: string): Promise<void>;
  bytes(path: string): Promise<Uint8Array>;
  move(from: string, to: string): Promise<void>;
  remove(path: string): void;
}

/**
 * Why a surah of a downloaded edition cannot be read: the download failed (no connection, or the
 * server did not answer: the app has no network module, so a failure is read as being offline),
 * or the file received is not the published one (its SHA-256 differs; it is thrown away).
 */
export class CommentaryUnavailableError extends Error {
  constructor(
    readonly reason: 'offline' | 'corrupted',
    message: string,
  ) {
    super(message);
    this.name = 'CommentaryUnavailableError';
  }
}

export const COMMENTARY_FOLDER = 'commentary';
const PART_SUFFIX = '.part';

/** Where a surah of an edition is kept: `commentary/<edition>/<sss>.json`. */
export function storedPathOf(editionId: string, surah: number): string {
  return `${COMMENTARY_FOLDER}/${editionId}/${String(surah).padStart(3, '0')}.json`;
}

export interface DownloadedSurahs {
  /** True when the surah is already on the phone: it opens without the network. */
  isStored(surah: number): boolean;
  /** The parsed file of a surah: from the phone, or downloaded, checked and kept first. */
  load(surah: number): Promise<unknown>;
}

/**
 * The surahs of one downloaded edition. A download goes to a `.part` file, is checked against the
 * expected SHA-256, then renamed: a cut or a wrong file never leaves a file that would be read.
 * A file kept on the phone was checked when it arrived and is not hashed again.
 */
export function downloadedSurahs(
  edition: DownloadedEdition,
  files: CommentaryFilesPort,
): DownloadedSurahs {
  if (edition.sha256.length !== 114) {
    throw new TypeError(
      `Edition "${edition.id}" must give 114 digests, not ${edition.sha256.length}`,
    );
  }
  return {
    isStored: (surah) => files.exists(storedPathOf(edition.id, surah)),
    async load(surah) {
      const path = storedPathOf(edition.id, surah);
      if (!files.exists(path)) {
        const part = `${path}${PART_SUFFIX}`;
        try {
          await files.download(edition.urlOf(surah), part);
        } catch (error) {
          if (files.exists(part)) files.remove(part);
          throw new CommentaryUnavailableError(
            'offline',
            `Surah ${surah} of ${edition.id} could not be downloaded: ${String(error)}`,
          );
        }
        const digest = sha256Hex(await files.bytes(part));
        if (digest !== edition.sha256[surah - 1]) {
          files.remove(part);
          throw new CommentaryUnavailableError(
            'corrupted',
            `Surah ${surah} of ${edition.id}: SHA-256 ${digest} is not the published file's`,
          );
        }
        await files.move(part, path);
      }
      try {
        return JSON.parse(await files.readText(path)) as unknown;
      } catch (error) {
        // A kept file that no longer reads is forgotten: the next opening downloads it again.
        files.remove(path);
        throw new CommentaryUnavailableError(
          'corrupted',
          `Surah ${surah} of ${edition.id} kept on the phone does not read: ${String(error)}`,
        );
      }
    },
  };
}
