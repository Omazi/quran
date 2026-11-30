/**
 * A link must not open the microphone (docs/SECURITY.md): `quranapp://listening` shows the screen
 * with its start button; only the app's own navigation starts the listening at once.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ComponentType } from 'react';

import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { pieceSizes } from '@/ui';
import { resetDeviceConditions, styleOf } from '@/ui/test-support/environment';

import { forgetOpenedInApp, markOpenedInApp } from '../in-app-open';
import { createScenarioEngine } from '../simulated/scenarios';

let mockEngine = createScenarioEngine('found');
let mockStart = jest.spyOn(mockEngine, 'start');

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
  useLocalSearchParams: () => ({}),
  Redirect: () => null,
}));
// A mock factory runs before imports: `require` is the only way to load the stand-in here.
// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-reanimated', () => require('../test-support/reanimated-stand-in'));
jest.mock('../speech-engine-door', () => ({
  ...jest.requireActual('../speech-engine-door'),
  createListeningEngine: () => mockEngine,
}));

beforeEach(() => {
  mockEngine = createScenarioEngine('found');
  mockStart = jest.spyOn(mockEngine, 'start');
  forgetOpenedInApp();
});
afterEach(resetDeviceConditions);

const route = () => jest.requireActual<{ default: ComponentType }>('@/app/listening').default;

describe('the listening route', () => {
  it('opened by a link: ready with a start button, the microphone untouched', async () => {
    await showLanguage('en');
    const ListeningRoute = route();
    await render(<ListeningRoute />);
    expect(screen.getByTestId('listening-ready')).toBeOnTheScreen();
    expect(mockStart).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Start Listening' }));
    expect(mockStart).toHaveBeenCalledTimes(1);
  });

  it('opened by a link: « Commencer l’écoute » moves the screen on, and « Arrêter » then closes it (D87)', async () => {
    await showLanguage('fr');
    // The permission is never answered: the screen stays on « Un instant… », as on the iPhone.
    jest.spyOn(mockEngine, 'getMicrophonePermission').mockReturnValue(new Promise(() => undefined));
    const ListeningRoute = route();
    await render(<ListeningRoute />);
    await fireEvent.press(screen.getByRole('button', { name: 'Commencer l’écoute' }));
    expect(screen.queryByTestId('listening-ready')).toBeNull();
    expect(screen.getByText('Un instant…')).toBeOnTheScreen();
    const { router } = jest.requireMock<{ router: { back: jest.Mock } }>('expo-router');
    router.back.mockClear();
    await fireEvent.press(screen.getByRole('button', { name: 'Arrêter' }));
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('its buttons are the app’s own 54-point capsules, not the system button (D87: dead on the iPhone)', async () => {
    await showLanguage('fr');
    jest.spyOn(mockEngine, 'getMicrophonePermission').mockReturnValue(new Promise(() => undefined));
    const ListeningRoute = route();
    await render(<ListeningRoute />);
    expect(styleOf(screen.getByTestId('listening-ready-action'))).toMatchObject({
      minHeight: pieceSizes.actionHeight,
    });
    await fireEvent.press(screen.getByTestId('listening-ready-action'));
    expect(styleOf(screen.getByTestId('listening-stop'))).toMatchObject({
      minHeight: pieceSizes.actionHeight,
    });
  });

  it('opened by the app itself: listens at once', async () => {
    await showLanguage('en');
    markOpenedInApp('listening');
    const ListeningRoute = route();
    await render(<ListeningRoute />);
    expect(screen.queryByTestId('listening-ready')).toBeNull();
    await waitFor(() => expect(mockStart).toHaveBeenCalledTimes(1), { timeout: 15_000 });
  });
});
