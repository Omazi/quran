/**
 * A written word as letters, each with the signs written on it. The tatweel (a stretch of the
 * line) is resolved here, so that the rules only see letters:
 *
 * - a tatweel carrying a hamza is a hamza (`شَيۡـٔٗا`, `ٱلۡـَٰٔنَ`, `بِـَٔايَٰتِنَا`);
 * - a tatweel carrying a small yeh and a vowel is a yeh (`يُحۡـِۧيَ`, `وَلِـِّۧيَ`);
 * - a tatweel carrying a small low noon is a noon (`نُـۨجِي`, 21:88);
 * - a tatweel carrying only a vowel gives it to the letter before (`كـَلَّا`);
 * - an empty tatweel is nothing (`لِّـجِبۡرِيلَ`).
 *
 * A tatweel left (a small yeh or a superscript alef alone) is a long vowel, read as such.
 */
import {
  ALEF,
  ALEF_MAKSURA,
  ALEF_WASLA,
  CONSONANT_OF,
  HAMZA,
  HAMZA_ABOVE,
  HAMZA_BELOW,
  IGNORED_SIGNS,
  NOON,
  SHADDA,
  SHORT_VOWEL_SIGNS,
  SMALL_HIGH_YEH,
  SMALL_LOW_NOON,
  SUPERSCRIPT_ALEF,
  TATWEEL,
  YEH,
} from './arabic';

export interface Letter {
  readonly base: string;
  /** The signs written on the letter, in the order of the text. */
  readonly marks: string;
}

export function hasSign(marks: string, ...signs: readonly string[]): boolean {
  return signs.some((sign) => marks.includes(sign));
}

function isLetterBase(character: string): boolean {
  return (
    CONSONANT_OF[character] !== undefined ||
    character === ALEF ||
    character === ALEF_WASLA ||
    character === ALEF_MAKSURA ||
    character === TATWEEL
  );
}

function withoutSigns(marks: string, ...signs: readonly string[]): string {
  return [...marks].filter((sign) => !signs.includes(sign)).join('');
}

function carriesOnlyVowels(marks: string): boolean {
  return marks !== '' && [...marks].every((sign) => hasSign(sign, ...SHORT_VOWEL_SIGNS, SHADDA));
}

function resolveTatweel(letters: readonly Letter[]): Letter[] {
  const resolved: Letter[] = [];
  for (const letter of letters) {
    const { base, marks } = letter;
    const previous = resolved[resolved.length - 1];
    if (base !== TATWEEL) {
      resolved.push(letter);
    } else if (hasSign(marks, HAMZA_ABOVE, HAMZA_BELOW)) {
      resolved.push({ base: HAMZA, marks: withoutSigns(marks, HAMZA_ABOVE, HAMZA_BELOW) });
    } else if (hasSign(marks, SMALL_HIGH_YEH) && hasSign(marks, ...SHORT_VOWEL_SIGNS, SHADDA)) {
      resolved.push({ base: YEH, marks: withoutSigns(marks, SMALL_HIGH_YEH) });
    } else if (hasSign(marks, SMALL_LOW_NOON)) {
      resolved.push({ base: NOON, marks: withoutSigns(marks, SMALL_LOW_NOON) });
    } else if (carriesOnlyVowels(marks) && previous !== undefined) {
      resolved[resolved.length - 1] = { base: previous.base, marks: previous.marks + marks };
    } else if (hasSign(marks, SMALL_HIGH_YEH, SUPERSCRIPT_ALEF)) {
      resolved.push(letter);
    }
  }
  return resolved;
}

/** The letters of one written word; signs before any letter, and ignored signs, are dropped. */
export function splitLetters(word: string): Letter[] {
  const letters: { base: string; marks: string }[] = [];
  for (const character of word) {
    if (IGNORED_SIGNS.has(character)) continue;
    const last = letters[letters.length - 1];
    if (isLetterBase(character)) letters.push({ base: character, marks: '' });
    else if (last !== undefined) last.marks += character;
  }
  return resolveTatweel(letters);
}
