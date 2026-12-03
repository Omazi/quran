import appJson from '../../../../app.json';
import { readRecitationsFlag } from '../recitations-flag';

describe('rule 15 — the flag opens only on a real true', () => {
  it('is open in the app since the owner’s decision of 3 December 2026 (D103, finishings)', () => {
    expect(readRecitationsFlag(appJson.expo.extra)).toBe(true);
  });

  it('opens only on a real true', () => {
    expect(readRecitationsFlag({ features: { recitations: true } })).toBe(true);
    expect(readRecitationsFlag({ features: { recitations: 'true' } })).toBe(false);
    expect(readRecitationsFlag({ features: { recitations: 1 } })).toBe(false);
    expect(readRecitationsFlag({ features: {} })).toBe(false);
    expect(readRecitationsFlag({ features: null })).toBe(false);
    expect(readRecitationsFlag(undefined)).toBe(false);
    expect(readRecitationsFlag('features')).toBe(false);
  });
});
