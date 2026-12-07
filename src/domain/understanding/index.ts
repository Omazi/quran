/**
 * Public API of "Comprendre ce passage" (D56): the facts of a surah from the mushaf's data, where
 * the reader opens for a verse, and the rules of the reviewed summaries (why it came down, the
 * story of the passage). See ./README.md.
 */
export { entryProblems, findUnderstanding, isShownIn, scopeVerses } from './entry-rules';
export type { VerseCountOf } from './entry-rules';
export { readingPlace, surahFacts } from './surah-facts';
export { withoutEditorNotes } from './editor-notes';
export {
  footnoteLines,
  paragraphsOf,
  separateIntroduction,
  sharedCommentarySpans,
} from './commentary-layout';
export type { IntroductionRule, VerseSpan } from './commentary-layout';
export { canOpenVerseSheet, verseSheetBlocks, verseSheetParts } from './verse-sheet';
export type {
  CommentaryEdition,
  CommentaryRole,
  CommentaryText,
  SheetBlock,
  SheetPart,
} from './verse-sheet';
export { CONTENT_LANGUAGES, UNDERSTANDING_TOPICS } from './types';
export type {
  ContentLanguage,
  EntryProblem,
  ReadingPlace,
  SourceReference,
  SurahFacts,
  Understanding,
  UnderstandingEntry,
  UnderstandingScope,
  UnderstandingTopic,
} from './types';
