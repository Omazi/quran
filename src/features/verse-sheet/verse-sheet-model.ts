import type { QuranStructure, VerseRef } from '@/domain/quran';
import {
  verseSheetBlocks,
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

/** A block of the sheet with what its signature needs. */
export interface VerseSheetBlockView extends SheetBlock {
  readonly language: ContentLanguage;
  readonly credit: EditionCredit;
  readonly version: string | null;
}

/** What the sources must give the sheet: the editions held, their texts, the verse's own text. */
export interface VerseSheetSources {
  readonly editions: readonly AvailableEdition[];
  readonly textOf: (editionId: string, verse: VerseRef) => Promise<CommentaryText | null>;
  /** The verse exactly as the Quran data layer stores it. */
  readonly verseText: (verse: VerseRef) => Promise<string>;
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
    return {
      ...block,
      language: edition.language,
      credit: edition.credit,
      version: edition.version,
    };
  });
}
