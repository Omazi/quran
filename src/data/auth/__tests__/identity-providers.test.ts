import { accountProblemOf } from '../auth-errors';
import {
  createAppleProvider,
  createGoogleProvider,
  readGoogleClientIds,
  type AppleModule,
  type GoogleModule,
} from '../identity-providers';
import { sha256Hex } from '../sha256';

async function problemOf(work: Promise<unknown>) {
  try {
    await work;
  } catch (error) {
    return accountProblemOf(error);
  }
  throw new Error('expected a failure');
}

function appleModule(overrides: Partial<AppleModule> = {}): AppleModule {
  return {
    isAvailableAsync: async () => true,
    signInAsync: async () => ({ identityToken: 'apple.jwt', fullName: { givenName: 'Omar' } }),
    AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
    ...overrides,
  };
}

describe('Sign in with Apple', () => {
  it('sends the hash of the nonce to Apple and keeps the raw one for Supabase', async () => {
    const signInAsync = jest.fn(appleModule().signInAsync);
    const apple = createAppleProvider({
      platform: 'ios',
      load: () => appleModule({ signInAsync }),
    });
    const credential = await apple.signIn();
    expect(credential.idToken).toBe('apple.jwt');
    expect(credential.givenName).toBe('Omar');
    const options = signInAsync.mock.calls[0]?.[0];
    expect(options?.nonce).toBe(sha256Hex(credential.nonce ?? ''));
    expect(options?.requestedScopes).toEqual([0, 1]);
  });

  it('is not offered off iOS, nor where the system says it cannot', async () => {
    expect(
      await createAppleProvider({ platform: 'android', load: appleModule }).isAvailable(),
    ).toBe(false);
    const unavailable = createAppleProvider({
      platform: 'ios',
      load: () => appleModule({ isAvailableAsync: async () => false }),
    });
    expect(await unavailable.isAvailable()).toBe(false);
    expect(await problemOf(unavailable.signIn())).toBe('not-configured');
  });

  it.each([
    ['ERR_REQUEST_CANCELED', 'cancelled'],
    ['ERR_REQUEST_UNKNOWN', 'not-configured'], // the capability missing from the signed app
    ['ERR_REQUEST_FAILED', 'unknown'],
  ])('%s is %s', async (code, problem) => {
    const apple = createAppleProvider({
      platform: 'ios',
      load: () =>
        appleModule({
          signInAsync: async () => {
            throw Object.assign(new Error('apple'), { code });
          },
        }),
    });
    expect(await problemOf(apple.signIn())).toBe(problem);
  });
});

function googleModule(signIn: GoogleModule['GoogleSignin']['signIn']): GoogleModule {
  return {
    GoogleSignin: {
      configure: jest.fn(),
      hasPlayServices: async () => true,
      signIn,
    },
    statusCodes: {
      SIGN_IN_CANCELLED: 'SIGN_IN_CANCELLED',
      IN_PROGRESS: 'IN_PROGRESS',
      PLAY_SERVICES_NOT_AVAILABLE: 'PLAY_SERVICES_NOT_AVAILABLE',
    },
  };
}

const IDS = {
  iosClientId: '1-ios.apps.googleusercontent.com',
  webClientId: '1-web.apps.googleusercontent.com',
};

describe('Google', () => {
  it('reads the client IDs the build put in extra.googleSignIn', () => {
    expect(readGoogleClientIds({ googleSignIn: { iosClientId: ' a ', webClientId: '' } })).toEqual({
      iosClientId: 'a',
      webClientId: '',
    });
    expect(readGoogleClientIds(undefined)).toEqual({ iosClientId: '', webClientId: '' });
  });

  it('without its client ID, is "not-configured" and never opens the native module', async () => {
    const load = jest.fn();
    const google = createGoogleProvider({
      platform: 'ios',
      clientIds: { iosClientId: '', webClientId: IDS.webClientId },
      load,
    });
    expect(await google.isAvailable()).toBe(false);
    expect(await problemOf(google.signIn())).toBe('not-configured');
    expect(load).not.toHaveBeenCalled();
  });

  it('gives the ID token and the first name', async () => {
    const module = googleModule(async () => ({
      type: 'success',
      data: { idToken: 'google.jwt', user: { givenName: 'Sarah' } },
    }));
    const google = createGoogleProvider({ platform: 'ios', clientIds: IDS, load: () => module });
    expect(await google.signIn()).toEqual({ idToken: 'google.jwt', givenName: 'Sarah' });
    expect(module.GoogleSignin.configure).toHaveBeenCalledWith({
      webClientId: IDS.webClientId,
      iosClientId: IDS.iosClientId,
    });
  });

  it('a closed sheet is "cancelled", a missing token "not-configured"', async () => {
    const cancelled = createGoogleProvider({
      platform: 'ios',
      clientIds: IDS,
      load: () => googleModule(async () => ({ type: 'cancelled', data: null })),
    });
    expect(await problemOf(cancelled.signIn())).toBe('cancelled');
    const noToken = createGoogleProvider({
      platform: 'android',
      clientIds: IDS,
      load: () =>
        googleModule(async () => ({
          type: 'success',
          data: { idToken: null, user: { givenName: null } },
        })),
    });
    expect(await problemOf(noToken.signIn())).toBe('not-configured');
  });

  it('is not offered on the web', async () => {
    const google = createGoogleProvider({ platform: 'web', clientIds: IDS, load: jest.fn() });
    expect(await google.isAvailable()).toBe(false);
  });
});
