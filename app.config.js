/**
 * The configuration of the app: app.json, plus what depends on the environment of the build.
 *
 * Google Sign-In needs, on iOS, a URL scheme made from the iOS client ID of Google
 * (docs/AUTH-SETUP.md, step 2). That ID is public (it ends up inside the app) but it belongs to the
 * owner's Google project, so it is not written in the repo: the build gives it in
 * `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` (or `expo.extra.googleSignIn.iosClientId`, empty in the repo).
 * The Google plugin refuses to run without a scheme, so without the ID it is simply left out: the
 * app still builds, and Google Sign-In stays unavailable (the screen must not offer it then).
 * No secret is ever read here: the "Client Secret" of Google lives only in the Supabase dashboard.
 *
 * @param {{ config: import('expo/config').ExpoConfig }} context
 * @returns {import('expo/config').ExpoConfig}
 */
function resolveConfig({ config }) {
  const extra = config.extra ?? {};
  const saved = readGoogleSignIn(extra.googleSignIn);
  const iosClientId =
    readClientId(process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID) ?? saved.iosClientId;
  const webClientId =
    readClientId(process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID) ?? saved.webClientId;
  // Empty strings when absent, not null: Expo turns a null of `extra` into `{}` in the build.
  const googleSignIn = { iosClientId: iosClientId ?? '', webClientId: webClientId ?? '' };
  const scheme = googleIosUrlScheme(iosClientId);
  const plugins = (config.plugins ?? []).filter((plugin) => pluginName(plugin) !== GOOGLE_PLUGIN);
  return {
    ...config,
    // The app reads them at run time (Constants.expoConfig.extra.googleSignIn).
    extra: { ...extra, googleSignIn },
    plugins: scheme === null ? plugins : [...plugins, [GOOGLE_PLUGIN, { iosUrlScheme: scheme }]],
  };
}

const GOOGLE_PLUGIN = '@react-native-google-signin/google-signin';

/** An OAuth client ID of Google: `<project number>-<id>.apps.googleusercontent.com`. */
const CLIENT_ID = /^([0-9]{1,30}-[a-z0-9]{1,64})\.apps\.googleusercontent\.com$/;

/** A client ID of Google, or null when the value is empty or is not one. */
function readClientId(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return CLIENT_ID.test(trimmed) ? trimmed : null;
}

function readGoogleSignIn(value) {
  const saved = typeof value === 'object' && value !== null ? value : {};
  return {
    iosClientId: readClientId(saved.iosClientId),
    webClientId: readClientId(saved.webClientId),
  };
}

/** The iOS URL scheme of an iOS client ID (its reversed form), or null without one. */
function googleIosUrlScheme(iosClientId) {
  const match = iosClientId === null ? null : CLIENT_ID.exec(iosClientId);
  return match === null ? null : `com.googleusercontent.apps.${match[1]}`;
}

function pluginName(plugin) {
  return Array.isArray(plugin) ? plugin[0] : plugin;
}

module.exports = resolveConfig;
module.exports.googleIosUrlScheme = googleIosUrlScheme;
module.exports.readClientId = readClientId;
