import { Redirect } from 'expo-router';

import { ScreenCheckLauncher, screenCheckLaunch } from '@/features/screen-check';

/**
 * Where the app opens: the tabs, on their first one, the garden. At the first launch the home
 * tells the first day itself (D150): there is no introduction screen before it. The iOS check's build (and no other) can ask for another screen
 * through a launch argument (`src/features/screen-check`).
 */
export default function StartRoute() {
  if (ScreenCheckLauncher !== null && screenCheckLaunch !== null) {
    return <ScreenCheckLauncher launch={screenCheckLaunch} />;
  }
  return <Redirect href="/(tabs)" />;
}
