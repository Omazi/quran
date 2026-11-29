/**
 * The sounds of one written word, read from its signs (docs/specs/transliteration.md, rules 1
 * to 8). What depends on the next word (a tanwin, a letter merged into the next word) is left
 * for the verse rules: a tanwin stays pending, and `mergesIntoNext` says the last letter was
 * absorbed by a doubled letter at the start of the next word.
 */
import {
  ALEF,
  ALEF_MAKSURA,
  ALEF_WASLA,
  CONSONANT_OF,
  DAMMA,
  FATHA,
  HAMZA_ABOVE,
  HAMZA_LETTERS,
  KASRA,
  LAM,
  MADDA,
  MEEM,
  NEVER_SAID,
  PREFIX_VOWEL,
  SAID_IN_PAUSE_ONLY,
  SHADDA,
  SHORT_VOWEL_SIGNS,
  SMALL_HIGH_MEEM,
  SMALL_HIGH_YEH,
  SMALL_LOW_MEEM,
  SMALL_WAW,
  SMALL_YEH,
  SUKUN,
  SUPERSCRIPT_ALEF,
  TANWIN_SIGNS,
  TATWEEL,
  WAW,
  YEH,
} from './arabic';
import { hasSign, splitLetters, type Letter } from './letters';
import {
  isPendingTanwin,
  isShortVowel,
  isVowel,
  pendingTanwin,
  tanwinParts,
  type Phoneme,
  type ShortVowel,
} from './phonemes';

/** The vowel each short vowel sign, or each tanwin sign, stands for. */
const VOWEL_OF_SIGN: Readonly<Record<string, ShortVowel>> = {
  [FATHA]: 'a',
  [DAMMA]: 'u',
  [KASRA]: 'i',
  'ً': 'a',
  'ٌ': 'u',
  'ٍ': 'i',
  'ٗ': 'a',
  'ٞ': 'u',
  'ٖ': 'i',
};

/**
 * The name of Allah (and lillāh, allāhumma): its long a is not written. Lam, an optional fatha
 * or kasra, lam with shadda and fatha (in either order: both encodings exist), heh.
 */
const NAME_OF_ALLAH = /\u0644[\u0650\u064E]?\u0644(?:\u0651\u064E|\u064E\u0651)\u0647/;

export interface WordContext {
  /** The written word after this one in the verse, or null for the last word. */
  readonly nextWord: string | null;
  /** True for the first word of the verse: an alif wasla is said there. */
  readonly startsVerse: boolean;
  /** True for the last word of the verse, read in pause. */
  readonly endsVerse: boolean;
}

export interface WordSounds {
  readonly sounds: Phoneme[];
  /** The last letter is absorbed by a doubled letter at the start of the next word (idgham). */
  readonly mergesIntoNext: boolean;
}

function vowelsIn(marks: string): ShortVowel[] {
  return SHORT_VOWEL_SIGNS.filter((sign) => marks.includes(sign)).map(
    (sign) => VOWEL_OF_SIGN[sign] ?? 'a',
  );
}

function tanwinsIn(marks: string): Phoneme[] {
  return TANWIN_SIGNS.filter((sign) => marks.includes(sign)).map((sign) =>
    pendingTanwin(VOWEL_OF_SIGN[sign] ?? 'a', false),
  );
}

function hasVowelSign(marks: string): boolean {
  return hasSign(marks, ...SHORT_VOWEL_SIGNS);
}

/** Turns the last sound into a long vowel when it is that short vowel, or adds the long vowel. */
function lengthenLast(sounds: Phoneme[], short: ShortVowel, long: Phoneme): void {
  if (sounds[sounds.length - 1] === short) sounds[sounds.length - 1] = long;
  else sounds.push(long);
}

/**
 * Whether the first consonant said in `word` is doubled (it carries a shadda), and which letter
 * it is. An alif wasla, and a bare lam after it (the article merged into a sun letter), are
 * skipped: "ar-raḥmān" starts with a doubled r.
 */
export function firstLetterDoubled(word: string): { isDoubled: boolean; base: string } {
  const letters = splitLetters(word);
  let index = 0;
  if (letters[0]?.base === ALEF_WASLA) {
    index = 1;
    if (letters.length > 2 && letters[1]?.base === LAM && letters[1].marks === '') index = 2;
  }
  const letter = letters[index];
  if (letter === undefined) return { isDoubled: false, base: '' };
  return { isDoubled: letter.marks.includes(SHADDA), base: letter.base };
}

/** The vowel an alif wasla takes at the start of a verse: a before the article, u or i else. */
function opening(letters: readonly Letter[]): ShortVowel {
  if (letters[1]?.base === LAM) return 'a';
  const thirdHasDamma = (letters[2]?.marks ?? '').includes(DAMMA);
  // "imshū" (38:6): the damma of the third letter is not original there.
  return thirdHasDamma && letters[1]?.base !== MEEM ? 'u' : 'i';
}

/** An article "al-" / "l-" whose lam is merged into the doubled sun letter after it. */
function isArticleLam(letters: readonly Letter[], index: number, isNameOfAllah: boolean): boolean {
  if (isNameOfAllah || index === 0) return false;
  return letters[index - 1]?.base === ALEF_WASLA || (index === 1 && letters[0]?.base === LAM);
}

/** "al-ḥamd", "bil-ghayb", "lil-muttaqīn": the article said, before a moon letter. */
function endsSaidArticle(letters: readonly Letter[], index: number): boolean {
  if (index === 0) return false;
  const before = letters[index - 1];
  const first = letters[0];
  return (
    before?.base === ALEF_WASLA ||
    (index === 1 && first?.base === LAM && first.marks.includes(KASRA))
  );
}

export function wordSounds(word: string, context: WordContext): WordSounds {
  const letters = splitLetters(word);
  const sounds: Phoneme[] = [];
  const isNameOfAllah = NAME_OF_ALLAH.test(word);
  let mergesIntoNext = false;
  let articlePending = false;

  letters.forEach((letter, index) => {
    const { base, marks } = letter;
    const next = letters[index + 1];
    const isLast = index === letters.length - 1;
    const previous = sounds[sounds.length - 1];

    if (base === ALEF_WASLA) {
      // Said only when the verse starts with it.
      if (context.startsVerse && index === 0) sounds.push(opening(letters));
      return;
    }
    if (base === TATWEEL) {
      // What `splitLetters` leaves on a tatweel: a long a or a long i.
      if (marks.includes(SUPERSCRIPT_ALEF)) lengthenLast(sounds, 'a', 'A');
      if (marks.includes(SMALL_HIGH_YEH)) lengthenLast(sounds, 'i', 'I');
      return;
    }
    if (marks.includes(NEVER_SAID)) return;

    if ((base === ALEF || base === ALEF_MAKSURA) && !hasSign(marks, ...SHORT_VOWEL_SIGNS, SHADDA)) {
      if (base === ALEF_MAKSURA && !marks.includes(SUPERSCRIPT_ALEF) && isPendingTanwin(previous)) {
        return; // "hudan": the alif maqsura only carries the tanwin
      }
      if (marks.includes(HAMZA_ABOVE)) {
        sounds.push("'", ...vowelsIn(marks));
      } else if (marks.includes(SAID_IN_PAUSE_ONLY)) {
        // "ana" goes on, "anā" in pause.
        if (context.endsVerse && isLast && previous === 'a') sounds[sounds.length - 1] = 'A';
      } else if (marks.includes(SUPERSCRIPT_ALEF) || previous === 'a') {
        lengthenLast(sounds, 'a', 'A');
      }
      return;
    }
    if (base === WAW && marks.includes(SUPERSCRIPT_ALEF) && !hasVowelSign(marks)) {
      lengthenLast(sounds, 'a', 'A'); // "ṣalāh" written with a waw
      return;
    }

    const isBare = !hasSign(marks, ...SHORT_VOWEL_SIGNS, SHADDA, SUKUN, ...TANWIN_SIGNS);
    if (base === WAW && previous === 'u' && isBare) {
      sounds[sounds.length - 1] = 'U';
      return;
    }
    if (base === YEH && previous === 'i' && isBare) {
      sounds[sounds.length - 1] = 'I';
      return;
    }
    if (HAMZA_LETTERS.has(base) && marks.includes(MADDA) && !hasVowelSign(marks)) {
      sounds.push("'", 'A');
      return;
    }

    const consonant = CONSONANT_OF[base];
    if (consonant === undefined) return;

    if (isBare) {
      // No vowel and no sukun: merged into a doubled letter after it, or hidden (ikhfa).
      if (marks.includes(SMALL_HIGH_MEEM)) {
        sounds.push('m'); // iqlab: "min ba‘d" said "mim ba‘d"
        return;
      }
      let isMerged = next !== undefined && next.marks.includes(SHADDA);
      if (next === undefined && context.nextWord !== null) {
        isMerged = firstLetterDoubled(context.nextWord).isDoubled;
        mergesIntoNext = mergesIntoNext || isMerged;
      }
      if (isMerged) {
        if (base === LAM && isArticleLam(letters, index, isNameOfAllah)) articlePending = true;
        return;
      }
      sounds.push(consonant);
      return;
    }

    // "wa-iyyāka", "fa-in", "bi-idhnihi": a hamza right after a one-letter prefix, that opens a
    // syllable with its vowel. A hamza with a sukun stays written: "fa’ti" (26:31), "wa’mur".
    const first = letters[0];
    const prefixVowel = first === undefined ? undefined : PREFIX_VOWEL[first.base];
    const isHamzaAfterPrefix =
      consonant === "'" &&
      index === 1 &&
      prefixVowel !== undefined &&
      first?.marks === prefixVowel &&
      isVowel(previous) &&
      hasVowelSign(marks);
    const said: Phoneme = isHamzaAfterPrefix ? '-' : consonant;

    // A verse that opens on a doubled letter (merged with the verse before) says it once.
    if (marks.includes(SHADDA) && !(context.startsVerse && sounds.length === 0)) {
      sounds.push(said);
      if (articlePending) {
        sounds.push('-');
        articlePending = false;
      }
    }
    if (said !== '-' || sounds[sounds.length - 1] !== '-') sounds.push(said);
    if (base === LAM && marks.includes(SUKUN) && endsSaidArticle(letters, index)) sounds.push('-');

    if (isNameOfAllah && base === LAM && marks.includes(SHADDA)) sounds.push('A');
    else sounds.push(...vowelsIn(marks));
    sounds.push(...tanwinsIn(marks));

    if (marks.includes(SUPERSCRIPT_ALEF)) lengthenLast(sounds, 'a', 'A');
    if (marks.includes(SMALL_WAW) && sounds[sounds.length - 1] === 'u') {
      sounds[sounds.length - 1] = 'U';
    }
    if (hasSign(marks, SMALL_YEH, SMALL_HIGH_YEH) && sounds[sounds.length - 1] === 'i') {
      sounds[sounds.length - 1] = 'I';
    }
    if (hasSign(marks, SMALL_HIGH_MEEM, SMALL_LOW_MEEM)) {
      // Iqlab of a tanwin, written as a tanwin or as a vowel with a small meem: "khāliqum basharan".
      const last = sounds[sounds.length - 1];
      if (isPendingTanwin(last)) {
        sounds[sounds.length - 1] = pendingTanwin(tanwinParts(last).vowel, true);
      } else if (isShortVowel(last)) {
        sounds[sounds.length - 1] = pendingTanwin(last, true);
      }
    }
  });

  // "yā ayyuhā", "yā ādam": a hamza right after the long a of "yā" starts a new syllable.
  if (sounds[0] === 'y' && sounds[1] === 'A' && sounds[2] === "'") sounds[2] = ' ';

  return { sounds, mergesIntoNext };
}
