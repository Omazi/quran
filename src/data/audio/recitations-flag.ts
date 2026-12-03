import Constants from 'expo-constants';

/**
 * The feature flag `recitations` of app.json (`expo.extra.features`): true only when it is a real
 * `true` (docs/specs/recitations.md, rule 15). Off, nothing of listening to a reciter is visible:
 * the reader keeps its "Bientôt". Opened in app.json on 3 December 2026 by the owner's decision
 * (D103, « Finitions du 3 décembre »), once the network, the lock screen and the silence of
 * « Répéter » were done and tested.
 */
export function readRecitationsFlag(extra: unknown): boolean {
  if (typeof extra !== 'object' || extra === null) return false;
  const { features } = extra as { features?: unknown };
  if (typeof features !== 'object' || features === null) return false;
  return (features as { recitations?: unknown }).recitations === true;
}

/** The flag of this build. */
export function isRecitationsEnabled(): boolean {
  return readRecitationsFlag(Constants.expoConfig?.extra);
}
