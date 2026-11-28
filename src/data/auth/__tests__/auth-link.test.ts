import { authLinkUrl, parseAuthLink } from '../auth-link';

describe('the links of the e-mails, once they open the app', () => {
  it('builds the addresses given to Supabase as redirect_to', () => {
    expect(authLinkUrl('reset-password')).toBe('quranapp://reset-password');
    expect(authLinkUrl('account-confirmed')).toBe('quranapp://account-confirmed');
  });

  it('reads the session of a reset link from the fragment', () => {
    expect(
      parseAuthLink(
        'quranapp://reset-password#access_token=a.b.c&expires_at=1&expires_in=3600&refresh_token=r1&token_type=bearer&type=recovery&sb=',
      ),
    ).toEqual({
      kind: 'session',
      path: 'reset-password',
      type: 'recovery',
      accessToken: 'a.b.c',
      refreshToken: 'r1',
      expiresIn: 3600,
    });
  });

  it('an expired or used link is "link-expired" (state 16)', () => {
    expect(
      parseAuthLink(
        'quranapp://reset-password#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired&sb=',
      ),
    ).toEqual({ kind: 'refused', path: 'reset-password', problem: 'link-expired' });
    expect(parseAuthLink('quranapp://reset-password?error_code=otp_expired')).toMatchObject({
      kind: 'refused',
    });
  });

  it('a link without a usable session is refused too, never half opened', () => {
    expect(parseAuthLink('quranapp://reset-password?code=abc')).toMatchObject({ kind: 'refused' });
    expect(parseAuthLink('quranapp://reset-password#access_token=a&expires_in=60')).toMatchObject({
      kind: 'refused',
    });
  });

  it('reads the confirmation of an address', () => {
    expect(
      parseAuthLink(
        'quranapp://account-confirmed#access_token=t&refresh_token=r&expires_in=3600&type=email_change',
      ),
    ).toMatchObject({ kind: 'session', path: 'account-confirmed', type: 'email_change' });
  });

  it('is not interested in the other links of the app', () => {
    expect(parseAuthLink('quranapp://invite/ABCD2345')).toBeNull();
    expect(parseAuthLink('https://example.com/reset-password#access_token=t')).toBeNull();
    expect(parseAuthLink('quranapp://')).toBeNull();
  });
});
