/**
 * « D'où vient ce passage ? » (D114): the first time « Reconnaître » opens, it says what it does
 * and waits for the button; the microphone stays off until then (the app asks for it at its first
 * use, with its reason: onboarding.md › Additional requests). Said once, remembered.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ComponentType } from 'react';

import { createMemoryStorage } from '@/data/storage/memory-storage';
import { DiscoveryLogProvider } from '@/features/discoveries';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { createDiscoveryLog, type DiscoveryLog } from '@/store';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import { forgetOpenedInApp, markOpenedInApp } from '../in-app-open';
import { createScenarioEngine } from '../simulated/scenarios';

let mockEngine = createScenarioEngine('found');
let mockStart = jest.spyOn(mockEngine, 'start');
let mockPermission = jest.spyOn(mockEngine, 'getMicrophonePermission');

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
  mockPermission = jest.spyOn(mockEngine, 'getMicrophonePermission');
  forgetOpenedInApp();
});
afterEach(async () => {
  await resetDeviceConditions();
  await showLanguage('fr');
});

const route = () => jest.requireActual<{ default: ComponentType }>('@/app/listening').default;

async function openRoute(log: DiscoveryLog) {
  const ListeningRoute = route();
  await render(
    <DiscoveryLogProvider log={log}>
      <ListeningRoute />
    </DiscoveryLogProvider>,
  );
}

describe('the first opening of « Reconnaître »', () => {
  it('says what it does and waits for the button, opened by the app itself', async () => {
    await showLanguage('fr');
    markOpenedInApp('listening');
    await openRoute(createDiscoveryLog(createMemoryStorage()));
    expect(await screen.findByTestId('listening-ready')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'D’où vient ce passage ?' })).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Tu entends une récitation ? Fais-la écouter : l’appli te dit la sourate et le verset.',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Commencer l’écoute' })).toBeOnTheScreen();
  });

  it('keeps the microphone off until the button: nothing is asked, nothing opens', async () => {
    await showLanguage('fr');
    markOpenedInApp('listening');
    await openRoute(createDiscoveryLog(createMemoryStorage()));
    await screen.findByTestId('listening-ready');
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 200));
    });
    expect(mockPermission).not.toHaveBeenCalled();
    expect(mockStart).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Commencer l’écoute' }));
    await waitFor(() => expect(mockStart).toHaveBeenCalledTimes(1), { timeout: 15_000 });
  });

  it('says under the button that the microphone is off until then', async () => {
    await showLanguage('fr');
    markOpenedInApp('listening');
    await openRoute(createDiscoveryLog(createMemoryStorage()));
    await screen.findByTestId('listening-ready');
    expect(screen.getByText('Le micro reste éteint jusque-là.')).toBeOnTheScreen();
  });

  it('says it in English and in Arabic', async () => {
    await showLanguage('en');
    markOpenedInApp('listening');
    await openRoute(createDiscoveryLog(createMemoryStorage()));
    await screen.findByTestId('listening-ready');
    expect(screen.getByText('The microphone stays off until then.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Start Listening' })).toBeOnTheScreen();
  });

  it('says it in Arabic', async () => {
    await showLanguage('ar');
    markOpenedInApp('listening');
    await openRoute(createDiscoveryLog(createMemoryStorage()));
    await screen.findByTestId('listening-ready');
    expect(screen.getByText('يبقى الميكروفون مغلقًا حتى ذلك الحين.')).toBeOnTheScreen();
  });

  it('waits for the device to say whether it was seen, and opens nothing meanwhile', async () => {
    await showLanguage('fr');
    markOpenedInApp('listening');
    let answer: (seen: boolean) => void = () => undefined;
    const slow: DiscoveryLog = {
      has: () => new Promise<boolean>((resolve) => (answer = resolve)),
      mark: () => Promise.resolve(),
    };
    await openRoute(slow);
    expect(screen.queryByTestId('listening-ready')).toBeNull();
    expect(mockStart).not.toHaveBeenCalled();
    expect(mockPermission).not.toHaveBeenCalled();
    await act(async () => answer(false));
    expect(await screen.findByTestId('listening-ready')).toBeOnTheScreen();
    expect(mockStart).not.toHaveBeenCalled();
  });

  it('is said once: the next opening by the app listens at once, as before', async () => {
    await showLanguage('fr');
    const storage = createMemoryStorage();
    markOpenedInApp('listening');
    await openRoute(createDiscoveryLog(storage));
    await screen.findByTestId('listening-ready');
    await act(async () => Promise.resolve());
    // Another opening, after a restart: the same storage.
    forgetOpenedInApp();
    markOpenedInApp('listening');
    await openRoute(createDiscoveryLog(storage));
    await waitFor(() => expect(mockStart).toHaveBeenCalledTimes(1), { timeout: 15_000 });
    expect(screen.queryByTestId('listening-ready')).toBeNull();
    expect(screen.queryByText('Le micro reste éteint jusque-là.')).toBeNull();
  });

  it('opened by a link, the first time: the same words, the microphone still off', async () => {
    await showLanguage('fr');
    await openRoute(createDiscoveryLog(createMemoryStorage()));
    await screen.findByTestId('listening-ready');
    expect(screen.getByRole('header', { name: 'D’où vient ce passage ?' })).toBeOnTheScreen();
    expect(screen.getByText('Le micro reste éteint jusque-là.')).toBeOnTheScreen();
    expect(mockStart).not.toHaveBeenCalled();
  });

  it('opened by a link, once seen: « Prêt quand tu l’es », as before, with no note', async () => {
    await showLanguage('fr');
    const storage = createMemoryStorage();
    await createDiscoveryLog(storage).mark('recognition-intro');
    await openRoute(createDiscoveryLog(storage));
    await screen.findByTestId('listening-ready');
    expect(screen.getByRole('header', { name: 'Prêt quand tu l’es' })).toBeOnTheScreen();
    expect(screen.queryByText('Le micro reste éteint jusque-là.')).toBeNull();
  });

  it('where the device cannot remember, the screen is as before (no intro, listens at once)', async () => {
    await showLanguage('fr');
    markOpenedInApp('listening');
    const ListeningRoute = route();
    await render(<ListeningRoute />);
    expect(screen.queryByTestId('listening-ready')).toBeNull();
    await waitFor(() => expect(mockStart).toHaveBeenCalledTimes(1), { timeout: 15_000 });
  });
});
