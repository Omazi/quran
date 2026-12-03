/**
 * « Comprendre », the sheet of a verse (D99): the verse in its gold frame, the meaning and the
 * tafsir of the interface language, each signed. Opened from the reader (the gold number of a
 * verse, or a long press on it) once its flag is on and a text exists in the language.
 */
export { readVerseSheetFlag, isVerseSheetFlagOn } from './verse-sheet-flag';
export { canOfferVerseSheet, useVerseSheetEntry, verseSheetHref } from './use-verse-sheet-entry';
export { useVerseSheet, type VerseSheetModel } from './use-verse-sheet';
export {
  contentLanguageOf,
  verseSheetPlace,
  type VerseSheetBlockView,
  type VerseSheetPlace,
  type VerseSheetSources,
} from './verse-sheet-model';
export { VerseSheetScreen, type VerseSheetScreenProps } from './verse-sheet-screen';
export { verseSheetPreview } from './verse-sheet-preview';
