import type { QuranStructure, VerseRef } from '@/domain/quran';
import {
  separateIntroduction,
  sharedCommentarySpans,
  withoutEditorNotes,
  type CommentaryText,
} from '@/domain/understanding';

import { readCommentaryFile } from './commentary-files';
import type { DownloadedSurahs } from './downloaded-commentary';
import type { ChosenEdition } from './editions';

/** The files bundled for one edition: its version, and one loader per surah, 1 to 114. */
export interface BundledEdition {
  /** The version the source gives (QuranEnc asks for it on every republication); null if none. */
  readonly version: string | null;
  readonly surahs: readonly (() => unknown)[];
}

export type BundledCommentary = Readonly<Record<string, BundledEdition>>;

/** An edition downloaded a surah at a time (D99, « Données du 3 décembre »). */
export interface DownloadedEditionSource {
  readonly version: string | null;
  readonly surahs: DownloadedSurahs;
}

/** An edition the app can show, with the version of its files and how they reach the phone. */
export interface AvailableEdition extends ChosenEdition {
  readonly version: string | null;
  /** `bundled`: inside the app; `download`: fetched at the first opening of a surah, then kept. */
  readonly delivery?: 'bundled' | 'download';
}

export interface CommentaryRepository {
  /** The chosen editions whose files are bundled or downloadable, in the order of the choice. */
  readonly editions: readonly AvailableEdition[];
  /**
   * An edition's text for a verse, exactly as stored; null where it says nothing there. A
   * downloaded edition rejects with `CommentaryUnavailableError` when its surah cannot be had.
   */
  textOf(editionId: string, verse: VerseRef): Promise<CommentaryText | null>;
  /** True when the verse's text must be downloaded first (it is not on the phone yet). */
  needsDownload(editionId: string, verse: VerseRef): boolean;
}

export interface CommentaryRepositoryOptions {
  readonly structure: QuranStructure;
  readonly editions: readonly ChosenEdition[];
  readonly bundled: BundledCommentary;
  readonly downloaded?: Readonly<Record<string, DownloadedEditionSource>>;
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
  downloaded = {},
}: CommentaryRepositoryOptions): CommentaryRepository {
  const chosenIds = new Set(editions.map((edition) => edition.id));
  for (const [id, files] of Object.entries(bundled)) {
    if (!chosenIds.has(id))
      throw new TypeError(`Bundled commentary of an unknown edition: "${id}"`);
    if (files.surahs.length !== structure.surahs.length) {
      throw new TypeError(`Edition "${id}" must bundle 114 surahs, not ${files.surahs.length}`);
    }
  }
  for (const id of Object.keys(downloaded)) {
    if (!chosenIds.has(id))
      throw new TypeError(`Downloaded commentary of an unknown edition: "${id}"`);
    if (bundled[id] !== undefined) throw new TypeError(`Edition "${id}" is bundled and downloaded`);
  }
  const available = editions.flatMap((edition): AvailableEdition[] => {
    const files = bundled[edition.id];
    if (files !== undefined) return [{ ...edition, version: files.version, delivery: 'bundled' }];
    const remote = downloaded[edition.id];
    if (remote !== undefined)
      return [{ ...edition, version: remote.version, delivery: 'download' }];
    return [];
  });
  const byId = new Map(available.map((edition) => [edition.id, edition]));
  const surahs = new Map<string, Promise<readonly (CommentaryText | null)[]>>();

  function rawSurah(editionId: string, surah: number): Promise<unknown> {
    const remote = downloaded[editionId];
    if (remote !== undefined) return remote.surahs.load(surah);
    const load = bundled[editionId]?.surahs[surah - 1];
    if (load === undefined) {
      return Promise.reject(new RangeError(`No edition "${editionId}" in the app`));
    }
    return Promise.resolve().then(load);
  }

  function loadSurah(editionId: string, surah: number) {
    const key = `${editionId}:${surah}`;
    const known = surahs.get(key);
    if (known !== undefined) return known;
    const edition = byId.get(editionId);
    const pending = rawSurah(editionId, surah).then((raw) => {
      const lines = readCommentaryFile(raw, editionId, surah, structure.surah(surah).verseCount);
      return laidOut(lines, surah, edition);
    });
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
    needsDownload(editionId, verse) {
      const remote = downloaded[editionId];
      if (remote === undefined || surahs.has(`${editionId}:${verse.surah}`)) return false;
      return !remote.surahs.isStored(verse.surah);
    },
  };
}

/**
 * The texts of a surah with what the edition's own shape tells (D99, « Données du 3 décembre »):
 * the notes of a modern editor taken out first (D130: no path of the app ever receives them), then
 * the introduction set apart from the verse that carries it, and the group of verses a repeated
 * commentary explains. Nothing else of the texts is touched.
 */
function laidOut(
  source: readonly (CommentaryText | null)[],
  surah: number,
  edition: AvailableEdition | undefined,
): readonly (CommentaryText | null)[] {
  const lines =
    edition?.marksEditorNotes === true
      ? source.map((line) =>
          line === null ? null : { ...line, text: withoutEditorNotes(line.text) },
        )
      : source;
  const spans = edition?.repeatsGroupedCommentary === true ? sharedCommentarySpans(lines) : null;
  const rule = edition?.introduction;
  return lines.map((line, index) => {
    if (line === null) return null;
    const verse = { surah, verse: index + 1 };
    const parts =
      rule === undefined
        ? { introduction: null, text: line.text }
        : separateIntroduction(line.text, rule, verse);
    return {
      ...line,
      text: parts.text,
      introduction: parts.introduction,
      sharedWith: spans?.[index] ?? null,
    };
  });
}
