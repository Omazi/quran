import { FOUND_MOTION } from '../config';
import { verseTokens, wordDelays } from '../views/written-verse';

describe('the verse that writes itself (v3)', () => {
  it('cuts the verses at their spaces only, each followed by its end mark', () => {
    expect(
      verseTokens([
        { text: 'إِذۡ أَوَى  ٱلۡفِتۡيَةُ', mark: '۝١٠' },
        { text: 'فَضَرَبۡنَا', mark: '۝١١' },
      ]),
    ).toEqual([
      { text: 'إِذۡ', isVerseMark: false },
      { text: 'أَوَى', isVerseMark: false },
      { text: 'ٱلۡفِتۡيَةُ', isVerseMark: false },
      { text: '۝١٠', isVerseMark: true },
      { text: 'فَضَرَبۡنَا', isVerseMark: false },
      { text: '۝١١', isVerseMark: true },
    ]);
  });

  it('writes a word every 60 ms, the pace of a pen', () => {
    expect(wordDelays(4)).toEqual([0, 60, 120, 180]);
    expect(wordDelays(0)).toEqual([]);
  });

  it('keeps a long passage under its time: the pace quickens instead', () => {
    const delays = wordDelays(120);
    expect(delays.at(-1)).toBeLessThanOrEqual(FOUND_MOTION.wordsMaxStaggerMs);
    expect(delays[1]).toBeLessThan(FOUND_MOTION.wordStaggerMs);
  });
});
