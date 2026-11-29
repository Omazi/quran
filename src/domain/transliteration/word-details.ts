/**
 * What the sheet of a tapped word shows besides the word: its syllables, and the sounds to watch
 * (a heavy letter, ‘ayn, a hamza, a sound French and English lack, a special reading of Hafs).
 */
import type { SpecialReading } from './exceptions';
import { isSeparator, isVowel, type Phoneme } from './phonemes';
import { spell, type SpellingScheme } from './spelling';

/** The letters worth a word of explanation, as sounds. `hamza`: a hamza that is written. */
export type WatchedLetter =
  'H' | 'S' | 'D' | 'T' | 'Z' | 'E' | 'hamza' | 'kh' | 'gh' | 'q' | 'th' | 'dh';

export type SoundToWatch =
  | { readonly kind: 'letter'; readonly letter: WatchedLetter }
  | { readonly kind: 'reading'; readonly reading: SpecialReading };

const WATCHED: Readonly<Partial<Record<Phoneme, WatchedLetter>>> = {
  H: 'H',
  S: 'S',
  D: 'D',
  T: 'T',
  Z: 'Z',
  E: 'E',
  "'": 'hamza',
  kh: 'kh',
  gh: 'gh',
  q: 'q',
  th: 'th',
  dh: 'dh',
};

/**
 * The sounds split at the spaces inside a written word (the disjoined letters, "yā ayyuhā"),
 * without the hyphens, and without the hamzas the word does not write (at the start of a part,
 * after a hyphen).
 */
function parts(sounds: readonly Phoneme[]): Phoneme[][] {
  const result: Phoneme[][] = [[]];
  let afterHyphen = false;
  for (const sound of sounds) {
    const part = result[result.length - 1] ?? [];
    if (sound === ' ') {
      result.push([]);
    } else if (sound === '-') {
      afterHyphen = true;
      continue;
    } else if (!(sound === "'" && (part.length === 0 || afterHyphen))) {
      part.push(sound);
    }
    afterHyphen = false;
  }
  return result.filter((part) => part.length > 0);
}

/**
 * The syllables of a word: a consonant followed by a vowel opens a new syllable once the current
 * one has its vowel ("al" "ḥam" "du"). Each part of a word written with a space is cut alone.
 */
export function syllablesOf(sounds: readonly Phoneme[], scheme: SpellingScheme): string[] {
  const syllables: string[] = [];
  for (const part of parts(sounds)) {
    let current: Phoneme[] = [];
    part.forEach((sound, index) => {
      const opensSyllable =
        !isVowel(sound) && isVowel(part[index + 1]) && current.some((item) => isVowel(item));
      if (opensSyllable) {
        syllables.push(spell(current, scheme, true));
        current = [];
      }
      current.push(sound);
    });
    syllables.push(spell(current, scheme, true));
  }
  return syllables;
}

/**
 * The sounds to watch in a word, in the order they come, each once; a special reading of the
 * exceptions table comes first. A hamza that opens the word is not written, so not shown.
 */
export function soundsToWatch(
  sounds: readonly Phoneme[],
  reading: SpecialReading | null,
): SoundToWatch[] {
  const found: SoundToWatch[] = reading === null ? [] : [{ kind: 'reading', reading }];
  const seen = new Set<WatchedLetter>();
  sounds.forEach((sound, index) => {
    const letter = WATCHED[sound];
    if (letter === undefined || seen.has(letter)) return;
    if (letter === 'hamza' && (index === 0 || isSeparator(sounds[index - 1]))) return;
    seen.add(letter);
    found.push({ kind: 'letter', letter });
  });
  return found;
}
