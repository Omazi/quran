/**
 * The sounds of a whole verse, word by word: the word rules, then what joins the words (a tanwin
 * before the next word, a letter merged across two words, a long vowel shortened before an alif
 * wasla), the pause at the end of the verse, the disjoined letters and the exceptions of Hafs
 * (docs/specs/transliteration.md, rules 9 to 14).
 *
 * Always exactly one list of sounds per written word: the reader lights the Latin word that
 * stands at the place of the Arabic one.
 */
import { splitVerseWords } from '../quran';

import {
  ALEF_WASLA,
  CONSONANT_OF,
  DAMMA,
  FATHA,
  IGNORED_SIGNS,
  KASRA,
  MADDA,
  SHADDA,
  SMALL_WAW,
  SMALL_YEH,
  SUKUN,
  TANWIN_SIGNS,
  TEH_MARBUTA,
} from './arabic';
import { exceptionsOfVerse, type ReadingException } from './exceptions';
import { hasSign, splitLetters } from './letters';
import {
  isConsonant,
  isLongVowel,
  isPendingTanwin,
  isShortVowel,
  shorten,
  tanwinParts,
  type Phoneme,
} from './phonemes';
import { firstLetterDoubled, wordSounds } from './word-rules';

/** The written word "ṭā hā" (20:1), the only disjoined letters written without a madda. */
const TA_HA = 'طه';

/** How each disjoined letter is named (alif lām mīm, kāf hā yā ‘ayn ṣād…). */
const LETTER_NAMES: Readonly<Record<string, readonly Phoneme[]>> = {
  ا: ['a', 'l', 'i', 'f'],
  ل: ['l', 'A', 'm'],
  م: ['m', 'I', 'm'],
  ص: ['S', 'A', 'd'],
  ر: ['r', 'A'],
  ك: ['k', 'A', 'f'],
  ه: ['h', 'A'],
  ي: ['y', 'A'],
  ع: ['E', 'a', 'y', 'n'],
  ط: ['T', 'A'],
  س: ['s', 'I', 'n'],
  ح: ['H', 'A'],
  ق: ['q', 'A', 'f'],
  ن: ['n', 'U', 'n'],
};

export interface VerseWordSounds {
  readonly sounds: readonly Phoneme[];
  /** The special reading of the word, when the exceptions table names it. */
  readonly exception: ReadingException | null;
}

/** The disjoined letters that open some surahs: a word without vowels, with a madda. */
export function isDisjoinedLetters(word: string): boolean {
  const isVowelled = hasSign(word, FATHA, DAMMA, KASRA, SUKUN, SHADDA, ...TANWIN_SIGNS);
  return !isVowelled && (word.includes(MADDA) || word === TA_HA);
}

function disjoinedLetterSounds(word: string): Phoneme[] {
  const sounds: Phoneme[] = [];
  for (const { base } of splitLetters(word)) {
    const name = LETTER_NAMES[base];
    if (name === undefined) continue;
    if (sounds.length > 0) sounds.push(' ');
    sounds.push(...name);
  }
  return sounds;
}

function startsWithAlifWasla(word: string): boolean {
  return splitLetters(word)[0]?.base === ALEF_WASLA;
}

/** A tanwin meets the next word: "-ni" before an alif wasla, m, merged, or a plain n. */
function joinTanwin(sounds: Phoneme[], nextWord: string): boolean {
  const last = sounds[sounds.length - 1];
  if (!isPendingTanwin(last)) return false;
  const { vowel, isMeem } = tanwinParts(last);
  sounds.pop();
  if (startsWithAlifWasla(nextWord)) {
    sounds.push(vowel, 'n', 'i');
    return false;
  }
  if (isMeem) {
    sounds.push(vowel, 'm');
    return false;
  }
  const { isDoubled, base } = firstLetterDoubled(nextWord);
  sounds.push(vowel);
  if (isDoubled && CONSONANT_OF[base] !== undefined) return true;
  sounds.push('n');
  return false;
}

/** The last word of a verse, read in pause: the final vowel falls, "-an" becomes "-ā", ة an h. */
function pause(sounds: Phoneme[], word: string): void {
  const hasMarbuta = word.includes(TEH_MARBUTA);
  const last = sounds[sounds.length - 1];
  if (isPendingTanwin(last)) {
    if (tanwinParts(last).vowel === 'a' && !hasMarbuta) sounds[sounds.length - 1] = 'A';
    else sounds.pop();
  } else if (isShortVowel(last)) {
    sounds.pop();
  }
  if (hasMarbuta && sounds[sounds.length - 1] === 't') sounds[sounds.length - 1] = 'h';
  // "lahū" in pause is "lah": the long vowel only written by a small waw or yeh falls too.
  const written = [...word].filter((character) => !IGNORED_SIGNS.has(character)).join('');
  const end = sounds[sounds.length - 1];
  const endsWithSmallVowel = written.endsWith(SMALL_WAW) || written.endsWith(SMALL_YEH);
  if (endsWithSmallVowel && (end === 'U' || end === 'I')) sounds.pop();
}

/**
 * The sounds of each word of a verse. `surah` and `verse` name the verse for the exceptions
 * table; the text is the verse exactly as the Uthmani text writes it. Throws a `RangeError` for
 * an empty text, or a word without any letter.
 */
export function verseSounds(text: string, surah: number, verse: number): VerseWordSounds[] {
  const words = splitVerseWords(text);
  const sounds: Phoneme[][] = [];
  const merges: boolean[] = [];

  words.forEach((word, index) => {
    if (splitLetters(word).length === 0) {
      throw new RangeError(`Word ${index} of ${surah}:${verse} has no letter: ${word}`);
    }
    const nextWord = words[index + 1] ?? null;
    if (isDisjoinedLetters(word)) {
      sounds.push(disjoinedLetterSounds(word));
      merges.push(false);
      return;
    }
    const result = wordSounds(word, {
      nextWord,
      startsVerse: index === 0,
      endsVerse: nextWord === null,
    });
    sounds.push(result.sounds);
    merges.push(result.mergesIntoNext);
  });

  for (let index = 0; index < sounds.length - 1; index += 1) {
    const current = sounds[index] ?? [];
    const nextWord = words[index + 1] ?? '';
    if (joinTanwin(current, nextWord)) merges[index] = true;
    // A long vowel is said short before an alif wasla: "fi l-arḍ".
    const last = current[current.length - 1];
    if (startsWithAlifWasla(nextWord) && isLongVowel(last)) {
      current[current.length - 1] = shorten(last);
    }
  }

  // The merged sound is written at the end of the word that gives it: "yakul lahū", "mir rabbihim".
  for (let index = 0; index < sounds.length - 1; index += 1) {
    const following = sounds[index + 1] ?? [];
    const [first, second] = following;
    if (merges[index] && following.length > 1 && first === second && isConsonant(first)) {
      following.shift();
      sounds[index]?.push(first);
    }
  }

  const lastIndex = words.length - 1;
  const lastWord = words[lastIndex] ?? '';
  const lastSounds = sounds[lastIndex];
  if (lastSounds !== undefined && !isDisjoinedLetters(lastWord)) pause(lastSounds, lastWord);

  const exceptions = exceptionsOfVerse(surah, verse);
  return sounds.map((wordSoundList, index) => {
    const exception = exceptions.get(index) ?? null;
    return { sounds: exception?.sounds ?? wordSoundList, exception };
  });
}
