import appJson from '../../../../app.json';
import { readRecitationsFlag } from '../recitations-flag';

describe('rule 15 — the flag stays closed until it is a real true', () => {
  it('is closed in the app of today: nothing of listening is visible', () => {
    expect(readRecitationsFlag(appJson.expo.extra)).toBe(false);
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
