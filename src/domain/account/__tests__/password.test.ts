import { ACCOUNT_CONFIG, meetsPasswordRule, passwordStrength } from '../index';

describe('The password (owner, 28 November 2026: 8 characters at least)', () => {
  describe('rule: 8 characters at least, with a digit or a symbol', () => {
    it.each(['jardin12', 'jardin!!', 'motdepasse1', 'a b c d 1', 'خديجة٢٠٢٦!!'])(
      '%s passes',
      (pw) => {
        expect(meetsPasswordRule(pw)).toBe(true);
      },
    );

    it.each([
      ['too short', 'jardi1!'],
      ['letters only', 'jardinier'],
      ['empty', ''],
    ])('%s fails', (_why, pw) => {
      expect(meetsPasswordRule(pw)).toBe(false);
    });

    it('the minimum is the owner’s, the maximum the server’s', () => {
      expect(ACCOUNT_CONFIG.passwordMinLength).toBe(8);
      expect(ACCOUNT_CONFIG.passwordMaxLength).toBe(72);
    });

    it('refuses more than 72 characters (the server would refuse them)', () => {
      expect(meetsPasswordRule(`${'a'.repeat(71)}12`)).toBe(false);
    });
  });

  describe('the gauge: three levels, as in the mockup (states 04, 07)', () => {
    it('nothing typed: no level', () => {
      expect(passwordStrength('')).toBe('empty');
    });

    it('below the rule: too weak', () => {
      expect(passwordStrength('abc')).toBe('weak');
      expect(passwordStrength('jardinier')).toBe('weak');
    });

    it('the rule met: fair', () => {
      expect(passwordStrength('jardin12')).toBe('fair');
    });

    it('long, or varied: strong', () => {
      expect(passwordStrength('jardinsecret1')).toBe('strong');
      expect(passwordStrength('Jardin1!')).toBe('strong');
    });

    it('a strong-looking password above the server’s limit is still too weak to send', () => {
      expect(passwordStrength(`Aa1!${'x'.repeat(70)}`)).toBe('weak');
    });
  });
});
