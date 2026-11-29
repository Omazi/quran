/**
 * The phonetics of a verse, word by word (D58): our own rules on the Uthmani text, written in the
 * French or the English spelling. Computed when a page is drawn (about a tenth of a millisecond
 * per verse), never stored: see docs/specs/transliteration.md, "Calcul".
 */
import type { VerseRef } from '../quran';

import type { ReviewStatus, SpecialReading } from './exceptions';
import { assertSpellingScheme, spell, type SpellingScheme } from './spelling';
import { verseSounds } from './verse-rules';
import { soundsToWatch, syllablesOf, type SoundToWatch } from './word-details';

export interface LatinWord {
  /** The word in Latin letters, as said in its place in the verse. */
  readonly text: string;
  readonly syllables: readonly string[];
  readonly soundsToWatch: readonly SoundToWatch[];
  /** The special reading of Hafs this word has, from the exceptions table, or null. */
  readonly specialReading: SpecialReading | null;
  /** Whether that special reading was reviewed by the qualified person; null without one. */
  readonly reviewStatus: ReviewStatus | null;
}

/**
 * One Latin word for each written word of the verse, in the same order. `text` is the verse
 * exactly as the Uthmani text writes it; `ref` names it, for the exceptions of Hafs. Throws a
 * `RangeError` for an unknown scheme, an empty text or a word without letters.
 */
export function transliterateVerse(
  text: string,
  ref: VerseRef,
  scheme: SpellingScheme,
): LatinWord[] {
  assertSpellingScheme(scheme);
  if (!Number.isInteger(ref.surah) || !Number.isInteger(ref.verse)) {
    throw new RangeError(`Invalid verse: ${ref.surah}:${ref.verse}`);
  }
  return verseSounds(text, ref.surah, ref.verse).map(({ sounds, exception }) => ({
    text: spell(sounds, scheme),
    syllables: syllablesOf(sounds, scheme),
    soundsToWatch: soundsToWatch(sounds, exception?.reading ?? null),
    specialReading: exception?.reading ?? null,
    reviewStatus: exception?.status ?? null,
  }));
}
