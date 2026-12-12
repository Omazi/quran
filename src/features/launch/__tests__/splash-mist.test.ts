/**
 * The first frame of the entrance is the native launch screen, exactly (D149; launching.md ›
 * Launch screens: nearly identical to the first screen, in the device's appearance): the same flat
 * mist in app.json and in the overlay, light and dark.
 */
import { entranceLook } from '@/ui';

const app = require('../../../../app.json') as {
  expo: { plugins: (string | [string, Record<string, unknown>])[] };
};

function splashOptions(): { backgroundColor: string; dark: { backgroundColor: string } } {
  const entry = app.expo.plugins.find(
    (plugin) => Array.isArray(plugin) && plugin[0] === 'expo-splash-screen',
  );
  if (!Array.isArray(entry)) throw new Error('No expo-splash-screen options in app.json');
  return entry[1] as { backgroundColor: string; dark: { backgroundColor: string } };
}

describe('the launch screen and the first frame of the entrance', () => {
  it('are the same mist, light and dark', () => {
    const options = splashOptions();
    expect(options.backgroundColor).toBe(entranceLook.mist.light);
    expect(options.dark.backgroundColor).toBe(entranceLook.mist.dark);
  });
});
