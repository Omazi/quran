/**
 * How the words of the text shown look while a voice is followed word by word (rule 8, D147).
 *
 * The microphone is followed on the Uthmani words of the mushaf (`followRecitation`), and the
 * reader may show the simple spelling, which writes one of those words as two in 61 verses. The
 * place where the two texts part ways is data, read from the texts (src/data/audio/timed-words);
 * here it is only applied, with the very correspondence the reciter's light uses (`shownWordsOf`).
 *
 * When several words followed fall on one word shown, their looks are merged. The rule never
 * hides what the person must do: a word to read again stays a word to read again, and a word
 * shown that the voice is in the middle of is the word of the moment.
 */

import { shownWordsOf, type WordDifference } from './word-alignment';

/**
 * How one word looks while the voice is followed. The same five values as the reader's `WordLook`
 * (src/features/reader/follow-model.ts), named here because the merging rule is domain logic.
 */
export type FollowedWordLook = 'read' | 'current' | 'reread' | 'upcoming' | 'plain';

/**
 * How one word shown looks when several words followed fall on it. In order: a word to read again
 * wins over everything (it is the only look that asks something of the person); then the word of
 * the moment; then a word the voice is inside of — half said, half still to say — which is the
 * word of the moment too; then what is read, then what is to come. `plain` only ever wins alone.
 */
function mergedLook(looks: readonly FollowedWordLook[]): FollowedWordLook {
  if (looks.includes('reread')) return 'reread';
  if (looks.includes('current')) return 'current';
  if (looks.includes('read')) return looks.includes('upcoming') ? 'current' : 'read';
  if (looks.includes('upcoming')) return 'upcoming';
  return 'plain';
}

/**
 * The looks of the words shown, from the looks of the words followed, or **null** when the texts
 * cannot be put in correspondence: the caller then lights nothing word by word (rule 8). The
 * light can never fall one word beside the word said; at worst it does not go word by word.
 *
 * `looks` holds one look per word of the text followed, in order; `difference` says where the text
 * shown cuts a word otherwise than the text followed (null when both cut alike).
 */
export function shownWordLooks(
  looks: readonly FollowedWordLook[],
  shownWordCount: number,
  difference: WordDifference | null,
): readonly FollowedWordLook[] | null {
  if (looks.length === 0) return null;
  const alignment = {
    shownWordCount,
    timedTextWordCount: looks.length,
    timedWordCount: looks.length,
    untimedAfterFirst: 0,
    difference,
  };
  const sources: FollowedWordLook[][] = [];
  for (const [index, look] of looks.entries()) {
    const shown = shownWordsOf(alignment, index + 1, index + 1);
    if (shown === null) return null;
    for (let word = shown.first; word <= shown.last; word += 1) {
      (sources[word - 1] ??= []).push(look);
    }
  }
  // A word shown that no word followed falls on would be left to guess: nothing is lit then.
  if (sources.length !== shownWordCount) return null;
  const merged: FollowedWordLook[] = [];
  for (const from of sources) {
    if (from === undefined || from.length === 0) return null;
    merged.push(mergedLook(from));
  }
  return merged;
}
