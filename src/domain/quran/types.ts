/**
 * Shared vocabulary of the Quran domain. Every other module speaks in these terms.
 * Numbers are 1-based, exactly as readers know them (surah 1..114, page 1..604...).
 */

export const SURAH_COUNT = 114;
export const VERSE_COUNT = 6236;
export const PAGE_COUNT = 604;
export const JUZ_COUNT = 30;
export const HIZB_COUNT = 60;
export const LINES_PER_PAGE = 15;
export const HIZB_PER_JUZ = 2;
/** Quarters of hizb (rub' al-hizb), marked ۞ in the mushaf when they start inside a surah. */
export const QUARTERS_PER_HIZB = 4;
export const QUARTER_COUNT = HIZB_COUNT * QUARTERS_PER_HIZB;
export const HALVES_PER_HIZB = 2;

/**
 * The three texts shipped with the app:
 * - `uthmani`: fully vowelled Uthmani script, the text of the mushaf pages;
 * - `uthmani-minimal`: the same Uthmani spelling with fewer signs (Tanzil "Uthmani Minimal");
 * - `imlaei`: the everyday (imlā'ī, "simple") spelling, without vowel marks, as the King Fahd
 *   Complex publishes it next to its Uthmani text (docs/DECISIONS.md, D41).
 *
 * Mushaf pages exist in `uthmani` only.
 */
export type QuranScript = 'uthmani' | 'uthmani-minimal' | 'imlaei';
export const DEFAULT_QURAN_SCRIPT: QuranScript = 'uthmani';

/** A verse reference such as "18:10" (surah 18, verse 10). */
export type VerseKey = `${number}:${number}`;

export interface VerseRef {
  readonly surah: number;
  readonly verse: number;
}

export interface Verse extends VerseRef {
  readonly key: VerseKey;
  /**
   * Text in the requested script (Uthmani by default), exactly as published by the source.
   * Words are separated by single spaces (U+0020): split it with `splitVerseWords` only.
   */
  readonly text: string;
}

export type RevelationPlace = 'meccan' | 'medinan';

export interface SurahInfo {
  readonly surah: number;
  readonly nameArabic: string;
  readonly nameTransliterated: string;
  readonly verseCount: number;
  readonly revelationPlace: RevelationPlace;
}

/**
 * First and last mushaf page of a hizb. A page on which a hizb ends and the next one
 * starts belongs to both ranges.
 */
export interface HizbPageRange {
  /** 1-based hizb number, 1..60. */
  readonly hizb: number;
  readonly firstPage: number;
  readonly lastPage: number;
}

/**
 * Where a verse sits in the divisions of the mushaf. Like the Madani mushaf in Hafs, there is
 * no eighth of hizb (thumun) (owner's decision, docs/DECISIONS.md, D93).
 */
export interface Divisions {
  /** 1..30 */
  readonly juz: number;
  /** 1..60 */
  readonly hizb: number;
  /** Quarter of hizb counted from the start of the Quran, 1..240. */
  readonly quarter: number;
  /** 1..4: 1 is the start of the hizb, 3 its second half. */
  readonly quarterInHizb: number;
  /** 1..2 */
  readonly halfInHizb: number;
}

/**
 * What the margin of the mushaf names at the start of a quarter: the juz (which is also a
 * hizb), the hizb, or a quarter, half or three quarters of the hizb.
 */
export type DivisionMark = 'juz' | 'hizb' | 'quarter' | 'half' | 'threeQuarters';

/**
 * The start of one of the 240 quarters of hizb, and the marker the mushaf prints there:
 * `juz` → الجزء <juz>, `hizb` → الحزب <hizb>, `quarter` → ربع الحزب <hizb>,
 * `half` → نصف الحزب <hizb>, `threeQuarters` → ثلاثة أرباع الحزب <hizb>.
 */
export interface DivisionStart {
  /** 1..240 */
  readonly quarter: number;
  readonly verse: VerseRef;
  readonly juz: number;
  readonly hizb: number;
  /** 1..4 */
  readonly quarterInHizb: number;
  readonly mark: DivisionMark;
}

/** How much of a hizb is read once a verse has been read (that verse included). */
export interface HizbProgress {
  readonly hizb: number;
  /** 0..4 */
  readonly quartersCompleted: number;
  /** 0..2 */
  readonly halvesCompleted: number;
  readonly hizbCompleted: boolean;
}

/** One word placed on a line of the printed mushaf. */
export interface MushafWord {
  readonly verseKey: VerseKey;
  /** 1-based position of the word inside its verse. */
  readonly position: number;
  readonly text: string;
}

export type MushafLine =
  | { readonly kind: 'surah-header'; readonly surah: number }
  | { readonly kind: 'basmala' }
  | {
      readonly kind: 'text';
      readonly words: readonly MushafWord[];
      /** Verses that end on this line, in reading order (their end-of-verse mark is drawn here). */
      readonly verseEnds: readonly { readonly afterWordIndex: number; readonly verse: number }[];
    };

export interface MushafPage {
  readonly page: number;
  /** Juz and hizb of the first verse of the page (a page can hold the start of the next one). */
  readonly juz: number;
  readonly hizb: number;
  readonly lines: readonly MushafLine[];
}

/**
 * What the rest of the app needs from Quran storage. Implemented in src/data.
 * Invalid input (page 605, surah 0, verse 300 of surah 1...) rejects with an explicit error.
 */
export interface QuranRepository {
  /** The page as printed, with its words in the Uthmani script. */
  getPage(page: number): Promise<MushafPage>;
  getVerse(key: VerseKey, script?: QuranScript): Promise<Verse>;
  getSurahVerses(surah: number, script?: QuranScript): Promise<readonly Verse[]>;
}
