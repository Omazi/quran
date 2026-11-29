import { createQuranWordBook } from '@/domain/recognition';

let book: ((word: string) => boolean) | null = null;

/**
 * True when `word` is one word of the Quran (D70), in either text the app ships: a word said in
 * place of the right one is one; a word the engine made up from a word it heard badly is not. The
 * list (`assets/recognition/quran-words.json`, 14 000 words) is read on the first call.
 */
export function isQuranWord(word: string): boolean {
  if (book === null) {
    const keys: unknown = require('../../../assets/recognition/quran-words.json');
    if (!Array.isArray(keys) || !keys.every((key) => typeof key === 'string')) {
      throw new Error('Corrupted Quran data: quran-words.json is not a list of words.');
    }
    book = createQuranWordBook(keys as string[]);
  }
  return book(word);
}
