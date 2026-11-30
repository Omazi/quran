import { forgetOpenedInApp, inAppMarkAge, markOpenedInApp, wasOpenedInApp } from '../in-app-open';

beforeEach(forgetOpenedInApp);

describe('the mark of an in-app opening', () => {
  it('is absent by default: a link carries none', () => {
    expect(wasOpenedInApp('listening')).toBe(false);
    expect(wasOpenedInApp('reader-follow')).toBe(false);
  });

  it('holds for its route only, and runs out', () => {
    markOpenedInApp('listening', 1_000);
    expect(wasOpenedInApp('listening', 1_500)).toBe(true);
    expect(wasOpenedInApp('reader-follow', 1_500)).toBe(false);
    expect(wasOpenedInApp('listening', 7_000)).toBe(false);
  });

  it('says its age for the journal, even run out, and nothing when there is none (D87)', () => {
    expect(inAppMarkAge('listening', 1_000)).toBeNull();
    markOpenedInApp('listening', 1_000);
    expect(inAppMarkAge('listening', 1_250)).toBe(250);
    expect(inAppMarkAge('listening', 9_000)).toBe(8_000);
    expect(inAppMarkAge('reader-follow', 1_250)).toBeNull();
  });
});
