import Constants from 'expo-constants';

/**
 * The feature flag `memorize` of app.json (`expo.extra.features`). On unless it is a real
 * `false`: the owner asked on 27 November 2026 that nothing be hidden while he tests ("ne cache
 * rien du tout"), so the "Mémoriser" section shows in the Coran tab; setting it to `false` takes
 * the section and the routes away.
 */
export function readMemorizeFlag(extra: unknown): boolean {
  if (typeof extra !== 'object' || extra === null) return true;
  const { features } = extra as { features?: unknown };
  if (typeof features !== 'object' || features === null) return true;
  return (features as { memorize?: unknown }).memorize !== false;
}

/** The flag of this build. */
export function isMemorizeEnabled(): boolean {
  return readMemorizeFlag(Constants.expoConfig?.extra);
}
