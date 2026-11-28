import Constants from 'expo-constants';

/**
 * The feature flag `friendsSignIn` of app.json (`expo.extra.features`): true only when it is a
 * real `true`. On since 27 November 2026 (owner: "ne cache aucun onglet, ne cache rien du tout"):
 * a person signed out sees the sign-in screen, whose Apple, Google and e-mail buttons say
 * "Bientôt disponible" while `SIGN_IN_PROVIDERS_READY` is false, and whose "Continuer sans
 * compte" opens the tab (the anonymous account, or the demonstration).
 */
export function readFriendsSignInFlag(extra: unknown): boolean {
  if (typeof extra !== 'object' || extra === null) return false;
  const { features } = extra as { features?: unknown };
  if (typeof features !== 'object' || features === null) return false;
  return (features as { friendsSignIn?: unknown }).friendsSignIn === true;
}

/** The flag of this build. */
export function isFriendsSignInEnabled(): boolean {
  return readFriendsSignInFlag(Constants.expoConfig?.extra);
}

/**
 * Whether Apple, Google and the e-mail lead somewhere. True since the account flow exists
 * (docs/design/compte, 28 November 2026): on a real client they open it, and where a provider is
 * not set up yet in the dashboards (docs/AUTH-SETUP.md) the flow itself says so calmly, without
 * entering the app. False keeps the old "Bientôt disponible" (tests of that answer).
 */
export const SIGN_IN_PROVIDERS_READY = true;
