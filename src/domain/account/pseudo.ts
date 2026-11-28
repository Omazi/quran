import { ACCOUNT_CONFIG } from './config';

/**
 * The pseudo that lets friends find a person (docs/design/compte, states 17 to 21). Decisions of
 * the owner (28 November 2026): Latin letters only, in every language, so that two pseudos never
 * look alike (Arabic letters of the same shape, Latin and Cyrillic twins) and every keyboard can
 * type it; it can be changed at any time. Stored in small letters; the server checks the same
 * rule and is the one that knows whether it is free.
 */

/** Why a pseudo cannot be used, said on the phone without asking the server. */
export type PseudoProblem =
  | { readonly kind: 'empty' }
  | { readonly kind: 'too-short'; readonly missing: number }
  | { readonly kind: 'too-long' }
  | { readonly kind: 'forbidden-character'; readonly character: string }
  | { readonly kind: 'must-start-with-letter' };

const ALLOWED = /^[a-z0-9._]$/;
const LETTER = /^[a-z]$/;

/**
 * The problem of a pseudo, or null when the rule is met. The order is the one the person meets:
 * a key that is not allowed is said at once (state 20), then the first character, then the
 * length (state 21).
 */
export function pseudoProblem(pseudo: string): PseudoProblem | null {
  if (typeof pseudo !== 'string') {
    throw new TypeError(
      `Invalid pseudo: expected text, got ${pseudo === null ? 'null' : typeof pseudo}`,
    );
  }
  if (pseudo === '') return { kind: 'empty' };
  // Code points, not UTF-16 units: an emoji is one character the person typed.
  const characters = Array.from(pseudo);
  const forbidden = characters.find((character) => !ALLOWED.test(character));
  if (forbidden !== undefined) return { kind: 'forbidden-character', character: forbidden };
  if (!LETTER.test(characters[0] ?? '')) return { kind: 'must-start-with-letter' };
  if (characters.length < ACCOUNT_CONFIG.pseudoMinLength) {
    return { kind: 'too-short', missing: ACCOUNT_CONFIG.pseudoMinLength - characters.length };
  }
  if (characters.length > ACCOUNT_CONFIG.pseudoMaxLength) return { kind: 'too-long' };
  return null;
}

/**
 * What the pseudo field keeps of the keys typed: the field already shows an "@", so the ones typed
 * in front are dropped, and Latin capitals become small letters (a keyboard that starts a word
 * with a capital must not make a pseudo fail). Nothing else is changed: a forbidden key stays, so
 * that the person is told about it rather than seeing it disappear.
 */
export function pseudoFromTyping(text: string): string {
  return text.replace(/^@+/, '').replace(/[A-Z]/g, (letter) => letter.toLowerCase());
}

/**
 * Names nobody may take, refused as "taken" (the same list as the server's): the app's name, the
 * roles people could mistake for the app speaking to them, and the name of God.
 */
export const RESERVED_PSEUDOS: ReadonlySet<string> = new Set([
  'jannatuk',
  'jannatouk',
  'jannah',
  'admin',
  'administrator',
  'administrateur',
  'root',
  'system',
  'support',
  'help',
  'aide',
  'contact',
  'info',
  'moderation',
  'moderator',
  'moderateur',
  'staff',
  'team',
  'equipe',
  'official',
  'officiel',
  'security',
  'securite',
  'quran',
  'coran',
  'allah',
  'null',
  'undefined',
  'anonymous',
  'anonyme',
]);

export function isReservedPseudo(pseudo: string): boolean {
  return RESERVED_PSEUDOS.has(pseudo);
}

/**
 * Common first names written in Arabic, as they are usually written in Latin letters: a letter by
 * letter reading has no vowels ("عمر" would give "mr").
 */
const ARABIC_NAMES: Readonly<Record<string, string>> = {
  محمد: 'mohamed',
  أحمد: 'ahmed',
  احمد: 'ahmed',
  محمود: 'mahmoud',
  مصطفى: 'mustapha',
  عمر: 'omar',
  علي: 'ali',
  عثمان: 'othmane',
  أبوبكر: 'abubakr',
  حسن: 'hassan',
  حسين: 'hussein',
  خالد: 'khaled',
  يوسف: 'yusuf',
  إبراهيم: 'ibrahim',
  ابراهيم: 'ibrahim',
  إسماعيل: 'ismail',
  اسماعيل: 'ismail',
  موسى: 'moussa',
  عيسى: 'issa',
  يحيى: 'yahya',
  آدم: 'adam',
  ادم: 'adam',
  نوح: 'nouh',
  سليمان: 'souleymane',
  داود: 'daoud',
  هارون: 'haroun',
  أيوب: 'ayoub',
  ايوب: 'ayoub',
  إلياس: 'ilyas',
  الياس: 'ilyas',
  زكريا: 'zakaria',
  حمزة: 'hamza',
  بلال: 'bilal',
  سعيد: 'said',
  كريم: 'karim',
  رشيد: 'rachid',
  عبدالله: 'abdallah',
  عبدالرحمن: 'abderrahmane',
  طارق: 'tarek',
  ياسين: 'yassine',
  أنس: 'anas',
  انس: 'anas',
  أمين: 'amine',
  امين: 'amine',
  مريم: 'maryam',
  فاطمة: 'fatima',
  خديجة: 'khadija',
  عائشة: 'aicha',
  زينب: 'zaynab',
  آمنة: 'amina',
  امنة: 'amina',
  أسماء: 'asma',
  اسماء: 'asma',
  سارة: 'sarah',
  هاجر: 'hajar',
  نور: 'nour',
  ليلى: 'layla',
  سلمى: 'salma',
  حفصة: 'hafsa',
  سمية: 'soumaya',
  رقية: 'roqaya',
  صفية: 'safiya',
  هدى: 'houda',
  إيمان: 'imane',
  ايمان: 'imane',
  ياسمين: 'yasmine',
  تغريد: 'taghreed',
};

/** A reading of each Arabic letter, for a name the list does not have. */
const ARABIC_LETTERS: Readonly<Record<string, string>> = {
  ا: 'a',
  أ: 'a',
  إ: 'i',
  آ: 'a',
  ب: 'b',
  ت: 't',
  ث: 'th',
  ج: 'j',
  ح: 'h',
  خ: 'kh',
  د: 'd',
  ذ: 'dh',
  ر: 'r',
  ز: 'z',
  س: 's',
  ش: 'sh',
  ص: 's',
  ض: 'd',
  ط: 't',
  ظ: 'z',
  ع: 'a',
  غ: 'gh',
  ف: 'f',
  ق: 'q',
  ك: 'k',
  ل: 'l',
  م: 'm',
  ن: 'n',
  ه: 'h',
  ة: 'a',
  ى: 'a',
  ء: '',
  ؤ: 'u',
  ئ: 'i',
};

function arabicWordInLatin(word: string): string {
  const known = ARABIC_NAMES[word];
  if (known !== undefined) return known;
  return Array.from(word)
    .map((letter, index) => {
      // و and ي are consonants at the start of a word and long vowels elsewhere.
      if (letter === 'و') return index === 0 ? 'w' : 'u';
      if (letter === 'ي') return index === 0 ? 'y' : 'i';
      return ARABIC_LETTERS[letter] ?? letter;
    })
    .join('');
}

const ARABIC_LETTER = /[ء-ي]/;
const ARABIC_MARKS = /[ً-ٰٟـ]/g;

/**
 * The first pseudo offered from the first name (state 17), or '' when nothing of it can be
 * written in a to z: the field then starts empty (README, decision 6). Accents are dropped, an
 * Arabic name is read in Latin letters, the words are joined by a dot, and the result is short
 * enough for the server to add a suffix when it is taken.
 */
export function pseudoBaseFromName(name: string): string {
  const words = name
    .normalize('NFKD')
    .replace(ARABIC_MARKS, '')
    .split(/[\s\-'’‐.]+/)
    .filter((word) => word !== '')
    .map((word) => (ARABIC_LETTER.test(word) ? arabicWordInLatin(word) : word))
    .map((word) =>
      word
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, ''),
    )
    .filter((word) => word !== '');
  const joined = words.join('.').replace(/^[^a-z]+/, '');
  const cut = joined.slice(0, ACCOUNT_CONFIG.pseudoBaseMaxLength).replace(/[._]+$/, '');
  return pseudoProblem(cut) === null ? cut : '';
}
