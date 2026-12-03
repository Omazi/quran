import type { VerseSpan } from './commentary-layout';
import type { ContentLanguage } from './types';

/**
 * The sheet of a verse, « Comprendre » (D99): the verse in its gold frame, then the words of
 * people about it, each with its source. This module decides which of those words are shown, from
 * the editions the app holds and the language of the interface. It never touches a text: what an
 * edition says is shown exactly as stored.
 *
 * The owner's rules of 3 December 2026:
 * - the meaning is a translation in the language of the interface (Rashid Maach in French, chosen
 *   on 3 December 2026 in place of Hamidullah; Pickthall in English, not in the app yet);
 * - in Arabic there is no translation: a short tafsir stands in place of the meaning when the app
 *   has one, otherwise there is no meaning at all;
 * - the tafsir is shown only in the language of the interface (recommendation of the mockup,
 *   question 5 A): Ibn Kathir, in Arabic, for an interface in Arabic; none in French or English.
 */

/** What an edition is: a translation of the meaning, or a tafsir (a short one, or a full one). */
export interface CommentaryEdition {
  /** Stable and unique: `rashid-fr`, `ibn-kathir-ar`. */
  readonly id: string;
  readonly role: 'meaning' | 'tafsir';
  /** A short tafsir (one or two sentences a verse), which may stand for the meaning in Arabic. */
  readonly isShort: boolean;
  readonly language: ContentLanguage;
}

/** The three parts the sheet may show, in this order. */
export type CommentaryRole = 'meaning' | 'shortTafsir' | 'tafsir';

/** One part of the sheet, and the edition it is read from. */
export interface SheetPart {
  readonly role: CommentaryRole;
  readonly editionId: string;
}

/** An edition's text for one verse, exactly as stored, with its notes when the edition has some. */
export interface CommentaryText {
  readonly text: string;
  readonly footnotes: string | null;
  /** An introduction the edition keeps at this verse, set apart from its text (Ibn Kathir, 1:1). */
  readonly introduction?: string | null;
  /** The verses this text explains together with this one, when it explains several. */
  readonly sharedWith?: VerseSpan | null;
}

/** A part that has a text for this verse. */
export interface SheetBlock extends SheetPart, CommentaryText {}

/** The parts of the sheet for an interface language, from the editions the app holds, in order. */
export function verseSheetParts(
  language: ContentLanguage,
  editions: readonly CommentaryEdition[],
): readonly SheetPart[] {
  const ids = new Set<string>();
  for (const edition of editions) {
    if (ids.has(edition.id)) throw new TypeError(`Two editions are named "${edition.id}"`);
    ids.add(edition.id);
  }
  const inLanguage = editions.filter((edition) => edition.language === language);
  const meaning =
    language === 'ar'
      ? inLanguage.find((edition) => edition.role === 'tafsir' && edition.isShort)
      : inLanguage.find((edition) => edition.role === 'meaning');
  const tafsir = inLanguage.find((edition) => edition.role === 'tafsir' && !edition.isShort);
  const parts: SheetPart[] = [];
  if (meaning !== undefined) {
    parts.push({ role: language === 'ar' ? 'shortTafsir' : 'meaning', editionId: meaning.id });
  }
  if (tafsir !== undefined) parts.push({ role: 'tafsir', editionId: tafsir.id });
  return parts;
}

/**
 * The parts that have something to say about this verse, with their text untouched. A part whose
 * edition has no text for the verse (an empty line, or a tafsir that comments on a group of verses
 * at another verse of the group) is left out rather than shown empty.
 */
export function verseSheetBlocks(
  parts: readonly SheetPart[],
  textOf: (editionId: string) => CommentaryText | null,
): readonly SheetBlock[] {
  const blocks: SheetBlock[] = [];
  for (const part of parts) {
    const content = textOf(part.editionId);
    if (content === null || content.text.trim() === '') continue;
    blocks.push({
      ...part,
      text: content.text,
      footnotes: content.footnotes,
      introduction: content.introduction ?? null,
      sharedWith: content.sharedWith ?? null,
    });
  }
  return blocks;
}

/**
 * Whether the reader offers the sheet: its flag is on and the interface language has at least one
 * part. Nothing unfinished is ever shown (owner, D99).
 */
export function canOpenVerseSheet(isFlagOn: boolean, parts: readonly SheetPart[]): boolean {
  return isFlagOn && parts.length > 0;
}
