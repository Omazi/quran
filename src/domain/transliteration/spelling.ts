/**
 * The last step: sounds written in Latin letters (owner's decision, D58). One skeleton, two
 * spellings: French ("ou", "ch", â î oû) for the French interface, English (u, sh, ā ī ū) for the
 * others. Both keep the dot under the heavy letters (ḥ ṣ ḍ ṭ ẓ), ‘ for ‘ayn and ’ for a hamza.
 */
import { isSeparator, type Phoneme } from './phonemes';

export type SpellingScheme = 'fr' | 'en';

export const SPELLING_SCHEMES: readonly SpellingScheme[] = ['fr', 'en'];

type WrittenSound = Exclude<Phoneme, 'aN' | 'iN' | 'uN' | 'aM' | 'iM' | 'uM'>;

const COMMON: Readonly<Record<WrittenSound, string>> = {
  "'": '’',
  b: 'b',
  t: 't',
  th: 'th',
  j: 'j',
  H: 'ḥ',
  kh: 'kh',
  d: 'd',
  dh: 'dh',
  r: 'r',
  z: 'z',
  s: 's',
  sh: 'sh',
  S: 'ṣ',
  D: 'ḍ',
  T: 'ṭ',
  Z: 'ẓ',
  E: '‘',
  gh: 'gh',
  f: 'f',
  q: 'q',
  k: 'k',
  l: 'l',
  m: 'm',
  n: 'n',
  h: 'h',
  w: 'w',
  y: 'y',
  a: 'a',
  i: 'i',
  u: 'u',
  A: 'ā',
  I: 'ī',
  U: 'ū',
  Ê: 'ē',
  '-': '-',
  ' ': ' ',
};

const SPELLINGS: Readonly<Record<SpellingScheme, Readonly<Record<WrittenSound, string>>>> = {
  en: COMMON,
  fr: {
    ...COMMON,
    sh: 'ch',
    u: 'ou',
    A: 'â',
    I: 'î',
    U: 'oû',
    Ê: 'ê',
  },
};

/** The letters drawn in colour when "Sons à soigner en couleur" is on: ḥ ṣ ḍ ṭ ẓ and ‘. */
export const HARD_LETTERS: ReadonlySet<string> = new Set(['ḥ', 'ṣ', 'ḍ', 'ṭ', 'ẓ', '‘']);

export function assertSpellingScheme(scheme: unknown): asserts scheme is SpellingScheme {
  if (scheme !== 'fr' && scheme !== 'en') {
    throw new RangeError(`Unknown spelling scheme: ${String(scheme)} (expected fr or en)`);
  }
}

function writtenSound(sound: Phoneme): sound is WrittenSound {
  return !['aN', 'iN', 'uN', 'aM', 'iM', 'uM'].includes(sound);
}

/**
 * The sounds written in one spelling. A hamza that opens the word, or follows a hyphen or a
 * space, is not written ("an", "wa-iyyāka"): the voice starts with it anyway. With
 * `keepsOpeningHamza` (a syllable inside a word) the opening hamza is written ("sa" "’a" "la").
 * A tanwin still pending is a defect of the rules: it throws.
 */
export function spell(
  sounds: readonly Phoneme[],
  scheme: SpellingScheme,
  keepsOpeningHamza = false,
): string {
  const spelling = SPELLINGS[scheme];
  let text = '';
  sounds.forEach((sound, index) => {
    if (!writtenSound(sound)) {
      throw new Error(`A tanwin was left undecided: ${sounds.join(' ')}`);
    }
    const before = sounds[index - 1];
    const opensWord = index === 0 ? !keepsOpeningHamza : isSeparator(before);
    if (sound === "'" && opensWord) return;
    text += spelling[sound];
  });
  return text;
}

export interface SpelledSegment {
  readonly text: string;
  /** True for a run of the hard letters (ḥ ṣ ḍ ṭ ẓ ‘). */
  readonly isHard: boolean;
}

/** A spelled word cut into runs of hard letters and of other letters, for the colour option. */
export function hardLetterSegments(text: string): SpelledSegment[] {
  const segments: SpelledSegment[] = [];
  for (const character of text) {
    const isHard = HARD_LETTERS.has(character);
    const last = segments[segments.length - 1];
    if (last !== undefined && last.isHard === isHard) {
      segments[segments.length - 1] = { text: last.text + character, isHard };
    } else {
      segments.push({ text: character, isHard });
    }
  }
  return segments;
}
