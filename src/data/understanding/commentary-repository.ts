import type { QuranStructure, VerseRef } from '@/domain/quran';
import type { CommentaryText } from '@/domain/understanding';

import { readCommentaryFile } from './commentary-files';
import type { ChosenEdition } from './editions';

/** The files bundled for one edition: its version, and one loader per surah, 1 to 114. */
export interface BundledEdition {
  /** The version the source gives (QuranEnc asks for it on every republication); null if none. */
  readonly version: string | null;
  readonly surahs: readonly (() => unknown)[];
}

export type BundledCommentary = Readonly<Record<string, BundledEdition>>;

/** An edition the app can show, with the version of its bundled files. */
export interface AvailableEdition extends ChosenEdition {
  readonly version: string | null;
}

export interface CommentaryRepository {
  /** The chosen editions whose files are bundled, in the order of the choice. */
  readonly editions: readonly AvailableEdition[];
  /** An edition's text for a verse, exactly as stored; null where it says nothing there. */
  textOf(editionId: string, verse: VerseRef): Promise<CommentaryText | null>;
}

export interface CommentaryRepositoryOptions {
  readonly structure: QuranStructure;
  readonly editions: readonly ChosenEdition[];
  readonly bundled: BundledCommentary;
}

/**
 * The commentaries of the sheet of a verse (D99), read surah by surah on demand: a surah's file is
 * parsed when a verse of it is first opened, never when the app starts. A surah read stays in
 * memory (a few hundred kilobytes at most for the longest tafsir surah); a load that fails is
 * forgotten, so the next opening tries again.
 */
export function createCommentaryRepository({
  structure,
  editions,
  bundled,
}: CommentaryRepositoryOptions): CommentaryRepository {
  const chosenIds = new Set(editions.map((edition) => edition.id));
  for (const [id, files] of Object.entries(bundled)) {
    if (!chosenIds.has(id))
      throw new TypeError(`Bundled commentary of an unknown edition: "${id}"`);
    if (files.surahs.length !== structure.surahs.length) {
      throw new TypeError(`Edition "${id}" must bundle 114 surahs, not ${files.surahs.length}`);
    }
  }
  const available = editions.flatMap((edition): AvailableEdition[] => {
    const files = bundled[edition.id];
    return files === undefined ? [] : [{ ...edition, version: files.version }];
  });
  const surahs = new Map<string, Promise<readonly (CommentaryText | null)[]>>();

  function loadSurah(editionId: string, surah: number) {
    const key = `${editionId}:${surah}`;
    const known = surahs.get(key);
    if (known !== undefined) return known;
    const load = bundled[editionId]?.surahs[surah - 1];
    if (load === undefined) {
      return Promise.reject(new RangeError(`No bundled edition "${editionId}"`));
    }
    const pending = Promise.resolve().then(() =>
      readCommentaryFile(load(), editionId, surah, structure.surah(surah).verseCount),
    );
    surahs.set(key, pending);
    pending.catch(() => surahs.delete(key));
    return pending;
  }

  return {
    editions: available,
    async textOf(editionId, verse) {
      structure.assertVerse(verse);
      const lines = await loadSurah(editionId, verse.surah);
      return lines[verse.verse - 1] ?? null;
    },
  };
}
