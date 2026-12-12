/** The drawings laid over each other for the clouds and the light on the gold (D149). */
import { crossfade } from '../crossfade';

const STEPS = [0, 0.5, 1];

describe('crossfade', () => {
  it('blends the two drawings around the value', () => {
    expect(crossfade(STEPS, 0, 0.25, 'blend')).toBeCloseTo(0.5);
    expect(crossfade(STEPS, 1, 0.25, 'blend')).toBeCloseTo(0.5);
    expect(crossfade(STEPS, 2, 0.25, 'blend')).toBe(0);
    expect(crossfade(STEPS, 2, 3, 'blend')).toBe(1);
    expect(crossfade(STEPS, 0, -1, 'blend')).toBe(1);
  });

  it('keeps the next drawing whole under the one fading out over it', () => {
    expect(crossfade(STEPS, 0, 0.25, 'over')).toBeCloseTo(0.5);
    expect(crossfade(STEPS, 1, 0.25, 'over')).toBe(1);
    expect(crossfade(STEPS, 2, 0.75, 'over')).toBe(1);
    // Past the last step nothing of the clouds is left.
    expect(crossfade(STEPS, 2, 1, 'over')).toBe(0);
  });
});
