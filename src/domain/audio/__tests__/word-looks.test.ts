/**
 * The looks of the words shown while a voice is followed word by word (rule 8, D147): the
 * correspondence of the two texts, the merging of the looks, and the guard that lights nothing
 * rather than the wrong word.
 */
import { shownWordLooks } from '../word-looks';

describe('the looks of the words shown', () => {
  it('leaves them as they are when both texts cut their words alike', () => {
    expect(shownWordLooks(['read', 'current', 'upcoming'], 3, null)).toEqual([
      'read',
      'current',
      'upcoming',
    ]);
  });

  it('gives both words shown the look of the word they spell, and moves the rest along', () => {
    // The text shown writes the second word followed as two words.
    expect(shownWordLooks(['read', 'current', 'upcoming'], 4, { kind: 'split', word: 2 })).toEqual([
      'read',
      'current',
      'current',
      'upcoming',
    ]);
    expect(shownWordLooks(['read', 'read', 'current'], 4, { kind: 'split', word: 1 })).toEqual([
      'read',
      'read',
      'read',
      'current',
    ]);
  });

  it('keeps a word to read again when it is written as two words', () => {
    expect(shownWordLooks(['reread', 'current'], 3, { kind: 'split', word: 1 })).toEqual([
      'reread',
      'reread',
      'current',
    ]);
  });

  it('calls a word shown the word of the moment when the voice is inside it', () => {
    // Two words followed, one word shown: one is said, the other is not yet.
    expect(
      shownWordLooks(['read', 'upcoming', 'upcoming'], 2, { kind: 'joined', word: 1 }),
    ).toEqual(['current', 'upcoming']);
  });

  it('a word to read again wins over the word of the moment when both are written as one', () => {
    expect(shownWordLooks(['reread', 'current'], 1, { kind: 'joined', word: 1 })).toEqual([
      'reread',
    ]);
  });

  it('lights nothing when the words shown are not as many as the correspondence says', () => {
    expect(shownWordLooks(['read', 'current'], 3, null)).toBeNull();
    expect(shownWordLooks(['read', 'current'], 2, { kind: 'split', word: 1 })).toBeNull();
    expect(shownWordLooks(['read', 'current'], 4, { kind: 'split', word: 1 })).toBeNull();
    expect(shownWordLooks(['read', 'current'], 3, { kind: 'split', word: 3 })).toBeNull();
  });

  it('lights nothing when there is no word followed at all', () => {
    expect(shownWordLooks([], 3, null)).toBeNull();
  });
});
