/**
 * The configuration of the build (app.config.js over app.json): the sign-in plugins are there,
 * and the build does not need the Google client ID to succeed.
 */
const resolveConfig = require('../../../app.config.js');
const appJson = require('../../../app.json');

const GOOGLE = '@react-native-google-signin/google-signin';
const IOS_ID = '123456789012-abcdefghijklmnopqrstuvwxyz012345.apps.googleusercontent.com';
const WEB_ID = '123456789012-zyxwvutsrqponmlkjihgfedcba543210.apps.googleusercontent.com';

const pluginNames = (config) =>
  (config.plugins ?? []).map((plugin) => (Array.isArray(plugin) ? plugin[0] : plugin));

const VARIABLES = ['EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID', 'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID'];

/** Resolves the config with these variables set, then puts the environment back, key by key. */
function resolveWith(environment, config = appJson.expo) {
  // The same object is kept (never `process.env = ...`): Expo's Babel preset reads through it.
  const saved = Object.fromEntries(VARIABLES.map((name) => [name, process.env[name]]));
  for (const name of VARIABLES) delete process.env[name];
  Object.assign(process.env, environment);
  try {
    return resolveConfig({ config: structuredClone(config) });
  } finally {
    for (const name of VARIABLES) {
      if (saved[name] === undefined) delete process.env[name];
      else process.env[name] = saved[name];
    }
  }
}

describe('Sign in with Apple', () => {
  it('is declared for iOS, with its plugin', () => {
    const config = resolveWith({});
    expect(config.ios.usesAppleSignIn).toBe(true);
    expect(pluginNames(config)).toContain('expo-apple-authentication');
  });
});

describe('Google Sign-In', () => {
  it('without a client ID: no Google plugin (it would stop the build), the rest unchanged', () => {
    const config = resolveWith({});
    expect(pluginNames(config)).not.toContain(GOOGLE);
    expect(pluginNames(config)).toEqual(pluginNames(appJson.expo));
    expect(config.extra.googleSignIn).toEqual({ iosClientId: '', webClientId: '' });
    expect(config.extra.supabase).toEqual(appJson.expo.extra.supabase);
    expect(config.extra.features).toEqual(appJson.expo.extra.features);
  });

  it('the repo holds no client ID', () => {
    expect(appJson.expo.extra.googleSignIn).toEqual({ iosClientId: '', webClientId: '' });
    expect(JSON.stringify(appJson)).not.toMatch(/googleusercontent|com\.googleusercontent/);
  });

  it('with the iOS client ID of the build: the plugin gets the reversed ID as URL scheme', () => {
    const config = resolveWith({
      EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: ` ${IOS_ID} `,
      EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: WEB_ID,
    });
    const google = config.plugins.filter((plugin) => Array.isArray(plugin) && plugin[0] === GOOGLE);
    expect(google).toEqual([
      [
        GOOGLE,
        {
          iosUrlScheme: 'com.googleusercontent.apps.123456789012-abcdefghijklmnopqrstuvwxyz012345',
        },
      ],
    ]);
    expect(config.extra.googleSignIn).toEqual({ iosClientId: IOS_ID, webClientId: WEB_ID });
  });

  it('a value that is not a client ID is ignored, never passed to the native project', () => {
    for (const value of [
      'not-an-id',
      'com.googleusercontent.apps.123-abc',
      '123-abc.apps.googleusercontent.com"; rm -rf /',
      '123-ABC.apps.googleusercontent.com',
      '',
    ]) {
      const config = resolveWith({ EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: value });
      expect(pluginNames(config)).not.toContain(GOOGLE);
      expect(config.extra.googleSignIn.iosClientId).toBe('');
    }
  });

  it('the ID can also come from expo.extra.googleSignIn; the environment wins', () => {
    const withSaved = {
      ...appJson.expo,
      extra: { ...appJson.expo.extra, googleSignIn: { iosClientId: IOS_ID, webClientId: '' } },
    };
    expect(pluginNames(resolveWith({}, withSaved))).toContain(GOOGLE);
    const other = '999-other.apps.googleusercontent.com';
    const config = resolveWith({ EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: other }, withSaved);
    expect(config.extra.googleSignIn.iosClientId).toBe(other);
  });

  it('the Google plugin is added once, even when app.json already lists it', () => {
    const listed = { ...appJson.expo, plugins: [...appJson.expo.plugins, GOOGLE] };
    const without = resolveWith({}, listed);
    expect(pluginNames(without)).not.toContain(GOOGLE);
    const withId = resolveWith({ EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: IOS_ID }, listed);
    expect(pluginNames(withId).filter((name) => name === GOOGLE)).toHaveLength(1);
  });
});

describe('the keychain module', () => {
  it('its config plugin is not used: its Android backup rules would leave the progress out', () => {
    expect(pluginNames(resolveWith({}))).not.toContain('expo-secure-store');
  });
});
