import { readMemorizeFlag } from '../flag';

describe('the feature flag `memorize`', () => {
  it('is on unless app.json turns it off (owner, 27 November 2026: hide nothing while testing)', () => {
    expect(readMemorizeFlag(undefined)).toBe(true);
    expect(readMemorizeFlag({})).toBe(true);
    expect(readMemorizeFlag({ features: {} })).toBe(true);
    expect(readMemorizeFlag({ features: { memorize: true } })).toBe(true);
  });

  it('is off only with a real `false`', () => {
    expect(readMemorizeFlag({ features: { memorize: false } })).toBe(false);
    expect(readMemorizeFlag({ features: { memorize: 'false' } })).toBe(true);
  });
});
