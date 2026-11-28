/**
 * The home screen does not load the voice model (docs/DECISIONS.md, D52): the living 3D garden is
 * the heaviest screen of the app, and Whisper base adds about 290 MB once loaded (measured with
 * the app's whisper.cpp, D52). The Quran tab still loads it ahead of time; a listening started
 * from the home loads it then.
 */
import { render, screen } from '@testing-library/react-native';

import HomeRoute from '@/app/(tabs)/index';
import { preloadVoiceModel } from '@/data/speech';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { AppStoreProvider } from '@/store';
import { createTestAppStore } from '@/store/test-support/test-store';
import { resetDeviceConditions } from '@/ui/test-support/environment';

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useIsFocused: () => true,
  useLocalSearchParams: () => ({}),
}));
jest.mock('@/data/speech', () => ({
  ...jest.requireActual<typeof import('@/data/speech')>('@/data/speech'),
  preloadVoiceModel: jest.fn(() => Promise.resolve()),
}));

afterEach(resetDeviceConditions);

/** Longer than the delay after which a screen that preloads asks for the model (1.5 s). */
const LONGER_THAN_THE_PRELOAD_DELAY_MS = 1800;

it('the home screen never asks for the voice model, even after the preload delay', async () => {
  await showLanguage('fr');
  await render(
    <AppStoreProvider store={createTestAppStore()}>
      <HomeRoute />
    </AppStoreProvider>,
  );
  expect(screen.getByTestId('home')).toBeOnTheScreen();
  await new Promise((resolve) => setTimeout(resolve, LONGER_THAN_THE_PRELOAD_DELAY_MS));
  expect(preloadVoiceModel).not.toHaveBeenCalled();
});
