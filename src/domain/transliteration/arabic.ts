/**
 * The letters and signs of the Uthmani text this module reads (KFGQPC Hafs, version 0.18
 * encoding, as `assets/data/verses/uthmani.json` holds it). Each meaning below was checked on
 * the data (docs/specs/transliteration.md, "Le texte écrit déjà la prononciation").
 */
import type { Consonant } from './phonemes';

export const FATHA = 'َ';
export const DAMMA = 'ُ';
export const KASRA = 'ِ';
/** Tanwin said clearly (izhar). */
export const TANWIN_FATHA = 'ً';
export const TANWIN_DAMMA = 'ٌ';
export const TANWIN_KASRA = 'ٍ';
/** "Successive" tanwin: its n merges into, or hides before, the next word. */
export const OPEN_TANWIN_FATHA = 'ٗ';
export const OPEN_TANWIN_DAMMA = 'ٞ';
export const OPEN_TANWIN_KASRA = 'ٖ';
export const SHADDA = 'ّ';
/** Small rounded zero: the letter is never said (the alif after the plural waw). */
export const NEVER_SAID = 'ْ';
/** Sukun: the letter is said without a vowel. */
export const SUKUN = 'ۡ';
export const MADDA = 'ٓ';
/** Superscript alef: a long a. */
export const SUPERSCRIPT_ALEF = 'ٰ';
/** Small waw, small yeh, small high yeh: a long u or i that the letters do not write. */
export const SMALL_WAW = 'ۥ';
export const SMALL_YEH = 'ۦ';
export const SMALL_HIGH_YEH = 'ۧ';
/** Small meem, above or below: iqlab, the n becomes an m before a b. */
export const SMALL_HIGH_MEEM = 'ۢ';
export const SMALL_LOW_MEEM = 'ۭ';
export const HAMZA_ABOVE = 'ٔ';
export const HAMZA_BELOW = 'ٕ';
/** Upright rectangular zero: the letter is said only in pause. */
export const SAID_IN_PAUSE_ONLY = '۠';
/** Small low noon (21:88, "nunjī"): an n the letters do not write. */
export const SMALL_LOW_NOON = 'ۨ';
/** Tatweel: a stretch of the line that carries signs of its own (a hamza, a small yeh). */
export const TATWEEL = 'ـ';

export const ALEF = 'ا';
export const ALEF_WASLA = 'ٱ';
export const ALEF_MAKSURA = 'ى';
export const HAMZA = 'ء';
export const LAM = 'ل';
export const MEEM = 'م';
export const NOON = 'ن';
export const WAW = 'و';
export const YEH = 'ي';
export const TEH_MARBUTA = 'ة';

export const SHORT_VOWEL_SIGNS = [FATHA, DAMMA, KASRA] as const;
export const TANWIN_SIGNS = [
  TANWIN_FATHA,
  TANWIN_DAMMA,
  TANWIN_KASRA,
  OPEN_TANWIN_FATHA,
  OPEN_TANWIN_DAMMA,
  OPEN_TANWIN_KASRA,
] as const;

/**
 * Signs that change nothing in the sounds written here: pause marks inside a verse, the hizb
 * and sajda signs, the small high seen (sakt, or a sad read as a seen: both in the exceptions
 * table), the imala and ishmam signs (exceptions table too).
 */
export const IGNORED_SIGNS: ReadonlySet<string> = new Set([
  'ۖ',
  'ۗ',
  'ۘ',
  'ۚ',
  'ۛ',
  'ۜ',
  '۞',
  'ۤ',
  '۩',
  '۪',
  '۬',
]);

/** The consonant each letter stands for. Teh marbuta is a t (an h in pause). */
export const CONSONANT_OF: Readonly<Record<string, Consonant>> = {
  ء: "'",
  أ: "'",
  إ: "'",
  ؤ: "'",
  ئ: "'",
  ب: 'b',
  ت: 't',
  ث: 'th',
  ج: 'j',
  ح: 'H',
  خ: 'kh',
  د: 'd',
  ذ: 'dh',
  ر: 'r',
  ز: 'z',
  س: 's',
  ش: 'sh',
  ص: 'S',
  ض: 'D',
  ط: 'T',
  ظ: 'Z',
  ع: 'E',
  غ: 'gh',
  ف: 'f',
  ق: 'q',
  ك: 'k',
  ل: 'l',
  م: 'm',
  ن: 'n',
  ه: 'h',
  و: 'w',
  ي: 'y',
  ة: 't',
};

/** Hamza on its own or on a seat. */
export const HAMZA_LETTERS: ReadonlySet<string> = new Set(['ء', 'أ', 'إ', 'ؤ', 'ئ']);

/**
 * One-letter words glued in front of another word, with the vowel each one takes: wa, fa, ka
 * with a fatha, bi and li with a kasra. "ba’īs" (7:165) is a root, not "bi" + a word.
 */
export const PREFIX_VOWEL: Readonly<Record<string, string>> = {
  '\u0648': FATHA,
  '\u0641': FATHA,
  '\u0643': FATHA,
  '\u0628': KASRA,
  '\u0644': KASRA,
};
