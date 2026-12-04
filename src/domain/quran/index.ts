/**
 * Public API of the Quran module: shared vocabulary, structure of the mushaf and integrity
 * of the text. Everything else in this folder is private. See docs/specs/quran.md and
 * ./README.md.
 */
export { canonicalQuranText } from './integrity';
export type { VersesBySurah } from './integrity';
export { buildMushafPage } from './mushaf-page';
export type { PageLayout, PageLineLayout, WordSegment } from './mushaf-page';
export { isSajdaVerse, SAJDA_SIGN, SAJDA_VERSES, sajdasOnPage } from './sajda';
export { createQuranStructure } from './structure';
export type { QuranStructure, QuranStructureData } from './structure';
export {
  DEFAULT_QURAN_SCRIPT,
  HALVES_PER_HIZB,
  HIZB_COUNT,
  HIZB_PER_JUZ,
  JUZ_COUNT,
  LINES_PER_PAGE,
  PAGE_COUNT,
  QUARTER_COUNT,
  QUARTERS_PER_HIZB,
  SURAH_COUNT,
  VERSE_COUNT,
} from './types';
export type {
  DivisionMark,
  Divisions,
  DivisionStart,
  HizbPageRange,
  HizbProgress,
  MushafLine,
  MushafPage,
  MushafWord,
  QuranRepository,
  QuranScript,
  RevelationPlace,
  SurahInfo,
  Verse,
  VerseKey,
  VerseRef,
} from './types';
export {
  assertHizbNumber,
  assertPageNumber,
  assertQuarterNumber,
  assertSurahNumber,
} from './validation';
export { formatVerseKey, parseVerseKey } from './verse-key';
export { splitVerseWords, WORD_SEPARATOR } from './words';
