/**
 * The sounds the rules produce, before any spelling. One alphabet for both spellings: the French
 * and the English spelling only differ in the last step (`schemes.ts`).
 */

/** H S D T Z: the heavy letters ḥ ṣ ḍ ṭ ẓ; E: ‘ayn; ': hamza. */
export type Consonant =
  | "'"
  | 'b'
  | 't'
  | 'th'
  | 'j'
  | 'H'
  | 'kh'
  | 'd'
  | 'dh'
  | 'r'
  | 'z'
  | 's'
  | 'sh'
  | 'S'
  | 'D'
  | 'T'
  | 'Z'
  | 'E'
  | 'gh'
  | 'f'
  | 'q'
  | 'k'
  | 'l'
  | 'm'
  | 'n'
  | 'h'
  | 'w'
  | 'y';

export type ShortVowel = 'a' | 'i' | 'u';

/** Long a, i, u; `Ê`: the long a said towards ê (imala, 11:41, from the exceptions table). */
export type LongVowel = 'A' | 'I' | 'U' | 'Ê';

/**
 * A tanwin waiting for the next word to decide how it sounds (n, m, merged, or "ni" before an
 * alif wasla). `N`: n; `M`: m (iqlab). Never part of a finished word.
 */
export type PendingTanwin = 'aN' | 'iN' | 'uN' | 'aM' | 'iM' | 'uM';

/** `-`: a hyphen (after the article, before a hamza after wa, fa, bi); ` `: a space inside one
 * written word (between the names of the disjoined letters, "yā ayyuhā"). */
export type Separator = '-' | ' ';

export type Phoneme = Consonant | ShortVowel | LongVowel | PendingTanwin | Separator;

const SHORT_VOWELS: ReadonlySet<Phoneme> = new Set<Phoneme>(['a', 'i', 'u']);
const LONG_VOWELS: ReadonlySet<Phoneme> = new Set<Phoneme>(['A', 'I', 'U', 'Ê']);
const PENDING_TANWINS: ReadonlySet<Phoneme> = new Set<Phoneme>([
  'aN',
  'iN',
  'uN',
  'aM',
  'iM',
  'uM',
]);
const SEPARATORS: ReadonlySet<Phoneme> = new Set<Phoneme>(['-', ' ']);

export function isShortVowel(sound: Phoneme | undefined): sound is ShortVowel {
  return sound !== undefined && SHORT_VOWELS.has(sound);
}

export function isLongVowel(sound: Phoneme | undefined): sound is LongVowel {
  return sound !== undefined && LONG_VOWELS.has(sound);
}

export function isVowel(sound: Phoneme | undefined): boolean {
  return isShortVowel(sound) || isLongVowel(sound);
}

export function isPendingTanwin(sound: Phoneme | undefined): sound is PendingTanwin {
  return sound !== undefined && PENDING_TANWINS.has(sound);
}

export function isSeparator(sound: Phoneme | undefined): sound is Separator {
  return sound !== undefined && SEPARATORS.has(sound);
}

export function isConsonant(sound: Phoneme | undefined): sound is Consonant {
  return sound !== undefined && !isVowel(sound) && !isPendingTanwin(sound) && !isSeparator(sound);
}

const LONG_OF_SHORT: Readonly<Record<ShortVowel, LongVowel>> = { a: 'A', i: 'I', u: 'U' };
const SHORT_OF_LONG: Readonly<Record<'A' | 'I' | 'U', ShortVowel>> = { A: 'a', I: 'i', U: 'u' };

export function lengthen(vowel: ShortVowel): LongVowel {
  return LONG_OF_SHORT[vowel];
}

/** A long vowel shortened (before an alif wasla); the imala keeps its colour. */
export function shorten(vowel: LongVowel): ShortVowel | LongVowel {
  return vowel === 'Ê' ? vowel : SHORT_OF_LONG[vowel];
}

const TANWIN_PARTS: Readonly<Record<PendingTanwin, { vowel: ShortVowel; isMeem: boolean }>> = {
  aN: { vowel: 'a', isMeem: false },
  iN: { vowel: 'i', isMeem: false },
  uN: { vowel: 'u', isMeem: false },
  aM: { vowel: 'a', isMeem: true },
  iM: { vowel: 'i', isMeem: true },
  uM: { vowel: 'u', isMeem: true },
};
const TANWIN_OF: Readonly<Record<ShortVowel, readonly [PendingTanwin, PendingTanwin]>> = {
  a: ['aN', 'aM'],
  i: ['iN', 'iM'],
  u: ['uN', 'uM'],
};

/** The vowel of a pending tanwin, and whether it already turned into an m (iqlab). */
export function tanwinParts(tanwin: PendingTanwin): { vowel: ShortVowel; isMeem: boolean } {
  return TANWIN_PARTS[tanwin];
}

export function pendingTanwin(vowel: ShortVowel, isMeem: boolean): PendingTanwin {
  return TANWIN_OF[vowel][isMeem ? 1 : 0];
}
