import { ARABIC_INK_OFFSET_EM, opticalShift } from '../optical';
import { fontFamily } from '../tokens';

describe('optical centring of the Arabic fonts', () => {
  it('has a measured offset for each Arabic font the app draws in a frame', () => {
    expect(Object.keys(ARABIC_INK_OFFSET_EM).sort()).toEqual(['quran', 'quranTitle']);
    expect(fontFamily.quranTitle).toBeDefined();
    expect(fontFamily.quran).toBeDefined();
  });

  it('measured offsets are small shares of the em (sanity: a wrong unit would be huge)', () => {
    for (const offset of Object.values(ARABIC_INK_OFFSET_EM)) {
      expect(Math.abs(offset)).toBeLessThan(0.3);
    }
  });

  it('moves the text up by the measured offset, in proportion to its size', () => {
    expect(opticalShift('quranTitle', 20)).toBeCloseTo(-ARABIC_INK_OFFSET_EM.quranTitle * 20);
    expect(opticalShift('quranTitle', 40)).toBeCloseTo(2 * opticalShift('quranTitle', 20));
    expect(opticalShift('quran', 27)).toBeCloseTo(-ARABIC_INK_OFFSET_EM.quran * 27);
  });

  it('refuses a size that is not a positive number', () => {
    expect(() => opticalShift('quran', 0)).toThrow(RangeError);
    expect(() => opticalShift('quran', Number.NaN)).toThrow(RangeError);
  });
});
