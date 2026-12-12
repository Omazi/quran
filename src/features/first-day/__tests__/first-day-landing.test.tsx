/**
 * The first day and the entrance (D149 × D150): the descent of the day's first opening comes down
 * onto the first moment of the first day, the bare earth at dawn, which the home's own garden
 * publishes (`publishLaunchLanding`) while that moment is shown. Through the real route, the real
 * story and the real publication.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import HomeRoute from '@/app/(tabs)/index';
import { chromeOf } from '@/features/home';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { launchLanding, resetLaunchSession } from '@/features/launch/launch-session';
import { AppStoreProvider } from '@/store';
import { createTestAppStore } from '@/store/test-support/test-store';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import { dawnInMorningLight } from '../story-sky';

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useIsFocused: () => true,
  useLocalSearchParams: () => ({}),
}));

const SCREEN = { width: 393, height: 852 };

// The views measure where they are in the window, as a phone answers: the home fills it.
type MeasureInWindow = (x: number, y: number, width: number, height: number) => void;
beforeEach(() => {
  const native = jest.requireActual<{ default: { measureInWindow: jest.Mock } }>(
    '@react-native/jest-preset/jest/MockNativeMethods',
  ).default;
  native.measureInWindow.mockImplementation((answer: MeasureInWindow) =>
    answer(0, 0, SCREEN.width, SCREEN.height),
  );
});

afterEach(async () => {
  resetLaunchSession();
  await resetDeviceConditions();
});

/** Lays out what the home measures: its top, its foot, and its garden. */
async function layOut() {
  const at = (y: number, height: number) => ({
    nativeEvent: { layout: { x: 0, y, width: SCREEN.width, height } },
  });
  await fireEvent(screen.getByTestId('home-top'), 'layout', at(0, 160));
  await fireEvent(screen.getByTestId('home-story-foot'), 'layout', at(700, 120));
  await fireEvent(screen.getByTestId('home-garden-3d'), 'layout', at(0, SCREEN.height));
}

async function openFirstDay() {
  await showLanguage('fr');
  await render(
    <AppStoreProvider store={createTestAppStore({ settings: { onboardingCompleted: false } })}>
      <HomeRoute />
    </AppStoreProvider>,
  );
  await layOut();
}

describe('the first day: the entrance lands on the bare earth (D150 × D149)', () => {
  it('publishes the bare earth at dawn as where the descent comes down', async () => {
    await openFirstDay();
    expect(screen.getByRole('header', { name: 'Une terre nue.' })).toBeOnTheScreen();
    const landing = launchLanding();
    expect(landing).not.toBeNull();
    if (landing === null) return;
    // The bare earth: no water around the island, no canal for the light to run along.
    expect(landing.ground.isWater).toBe(false);
    expect(landing.canals).toEqual([]);
    // The story's dawn, whatever the hour of the phone: the descent comes down onto it.
    const dawn = chromeOf(dawnInMorningLight(), 'light').sky;
    expect(landing.sky.top).toBe(dawn.top);
    // Lit by the morning: no night share, so the day's clouds and no night cast on the picture.
    expect(landing.night).toBe(0);
    // Its still picture is the garden of day one, and the title takes the focus afterwards.
    // Framed as the mockup frames the story: the picture box 585 points on 402, so the descent
    // comes down onto the island close, at the scale the story then shows (D150).
    expect(landing.pictureRect.width).toBeCloseTo((585 / 402) * SCREEN.width, 0);
    expect(landing.picture()).not.toBeNull();
    expect(landing.focusTitle).toEqual(expect.any(Function));
  });

  it('stops publishing once the story has left the bare earth', async () => {
    await openFirstDay();
    expect(launchLanding()).not.toBeNull();
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Passer' }));
    });
    expect(launchLanding()).toBeNull();
  });
});
