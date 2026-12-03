import Constants from 'expo-constants';

/**
 * The feature flag `recitations` of app.json (`expo.extra.features`): true only when it is a real
 * `true` (docs/specs/recitations.md, rule 15). Off, nothing of listening to a reciter is visible:
 * the reader keeps its "Bientôt". It stays off until the screens of the reader are built and
 * tried on an iPhone (D102). Today the flag is absent from app.json.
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
