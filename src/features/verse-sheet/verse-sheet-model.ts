import type { QuranStructure, VerseRef } from '@/domain/quran';
import {
  editorNoteParagraphs,
  footnoteLines,
  paragraphsOf,
  verseSheetBlocks,
  type CommentaryRole,
  type CommentaryRun,
  type CommentaryText,
  type ContentLanguage,
  type SheetBlock,
  type SheetPart,
} from '@/domain/understanding';
import type { AvailableEdition, EditionCredit } from '@/data/understanding';

/** Where the verse is: the words of the sheet's title and the line under it. */
export interface VerseSheetPlace {
  readonly surahName: string;
  readonly verse: number;
  readonly page: number;
  readonly juz: number;
}

/** A paragraph as the screen draws it: runs of the author's words and of the editor's notes. */
export type VerseSheetParagraph = readonly CommentaryRun[];

/** A block of the sheet with what its signature and its layout need. */
export interface VerseSheetBlockView extends SheetBlock {
  readonly language: ContentLanguage;
  readonly credit: EditionCredit;
  readonly version: string | null;
  /** The text in the source's own lines (nothing rewritten). */
  readonly paragraphs: readonly VerseSheetParagraph[];
  /** The notes, one per line, or null. */
  readonly footnoteLines: readonly string[] | null;
  /** The introduction kept at this verse, in its lines, or null. */
  readonly introductionParagraphs: readonly VerseSheetParagraph[] | null;
}

/**
 * A part whose text is not there yet: its surah is being downloaded, or could not be (no
 * connection, or a file that is not the published one).
 */
export interface VerseSheetPendingPart {
  readonly role: CommentaryRole;
  readonly editionId: string;
  readonly state: 'downloading' | 'offline' | 'failed';
}

/** What the sources must give the sheet: the editions held, their texts, the verse's own text. */
export interface VerseSheetSources {
  readonly editions: readonly AvailableEdition[];
  readonly textOf: (editionId: string, verse: VerseRef) => Promise<CommentaryText | null>;
  /** The verse exactly as the Quran data layer stores it. */
  readonly verseText: (verse: VerseRef) => Promise<string>;
  /**
   * True when an edition's text for the verse must be downloaded first (D99, « Données du
   * 3 décembre »); the sheet then opens without it and shows the download. Absent: never.
   */
  readonly needsDownload?: (editionId: string, verse: VerseRef) => boolean;
}

function layoutOf(text: string, marksEditorNotes: boolean): readonly VerseSheetParagraph[] {
  return marksEditorNotes
    ? editorNoteParagraphs(text)
    : paragraphsOf(text).map((line) => [{ text: line, isNote: false }]);
}

const STRAIGHT_APOSTROPHE = /'/g;
const TYPOGRAPHIC_APOSTROPHE = '’';

/** The interface language as a language of the texts; French, the reference, for any other. */
export function contentLanguageOf(language: string): ContentLanguage {
  const base = language.slice(0, 2);
  return base === 'ar' || base === 'en' ? base : 'fr';
}

/** The surah's name in the interface language (Arabic in Arabic), the page and the juz. */
export function verseSheetPlace(
  structure: QuranStructure,
  verse: VerseRef,
  language: ContentLanguage,
): VerseSheetPlace {
  const surah = structure.surah(verse.surah);
  return {
    surahName:
      language === 'ar'
        ? surah.nameArabic
        : surah.nameTransliterated.replace(STRAIGHT_APOSTROPHE, TYPOGRAPHIC_APOSTROPHE),
    verse: verse.verse,
    page: structure.pageOfVerse(verse),
    juz: structure.juzOfVerse(verse),
  };
}

/** The blocks that have a text for the verse, each with its edition's signature. */
export function blockViews(
  parts: readonly SheetPart[],
  texts: ReadonlyMap<string, CommentaryText | null>,
  editions: readonly AvailableEdition[],
): readonly VerseSheetBlockView[] {
  return verseSheetBlocks(parts, (id) => texts.get(id) ?? null).map((block) => {
    const edition = editions.find((candidate) => candidate.id === block.editionId);
    if (edition === undefined) throw new RangeError(`No edition "${block.editionId}"`);
    const marks = edition.marksEditorNotes === true;
    const introduction = block.introduction ?? null;
    return {
      ...block,
      language: edition.language,
      credit: edition.credit,
      version: edition.version,
      paragraphs: layoutOf(block.text, marks),
      footnoteLines: block.footnotes === null ? null : footnoteLines(block.footnotes),
      introductionParagraphs: introduction === null ? null : layoutOf(introduction, marks),
    };
  });
}
