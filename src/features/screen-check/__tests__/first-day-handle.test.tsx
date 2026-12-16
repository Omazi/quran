/**
 * The crash hunt plays the real first day through the handle the home leaves for it (D152):
 * the same handlers the gestures call, from the bare earth to « Créer mon jardin ».
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import HomeRoute from '@/app/(tabs)/index';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { AppStoreProvider } from '@/store';
import { createTestAppStore } from '@/store/test-support/test-store';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import { runFirstDayScript, type FirstDayHandle } from '../first-day-run';
import { closeHandles, getHandle, openHandles } from '../handles';

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useIsFocused: () => true,
  useLocalSearchParams: () => ({}),
}));

jest.mock('@/features/feedback', () => ({
  ...jest.requireActual('@/features/feedback'),
  playFeedback: jest.fn(),
  playHaptic: jest.fn(),
}));

const SCREEN = { width: 402, height: 874 };

afterEach(async () => {
  closeHandles();
  await resetDeviceConditions();
});

async function openFirstDay() {
  openHandles();
  await showLanguage('fr');
  const store = createTestAppStore({ settings: { onboardingCompleted: false } });
  await render(
    <AppStoreProvider store={store}>
      <HomeRoute />
    </AppStoreProvider>,
  );
  const at = (y: number, height: number) => ({
    nativeEvent: { layout: { x: 0, y, width: SCREEN.width, height } },
  });
  await fireEvent(screen.getByTestId('home-top'), 'layout', at(0, 160));
  await fireEvent(screen.getByTestId('home-story-foot'), 'layout', at(720, 120));
  await fireEvent(screen.getByTestId('home-garden-3d'), 'layout', at(0, SCREEN.height));
  return store;
}

describe('the first day played through its handle (D152)', () => {
  it('goes from the bare earth to the home, as the crash hunt plays it', async () => {
    jest.useFakeTimers();
    try {
      const store = await openFirstDay();
      const handle = getHandle<FirstDayHandle>('first-day');
      expect(handle?.phase()).toBe('earth');
      // One clock for the story's timers and the script's sleeps: the test moves it.
      let clock = 0;
      const sleeping: { until: number; wake: () => void }[] = [];
      const lines: string[] = [];
      let result: string | undefined;
      const run = runFirstDayScript({
        waitForHandle: async <T,>() => handle as T,
        sleep: (ms) =>
          new Promise<void>((wake) => {
            sleeping.push({ until: clock + ms, wake });
          }),
        log: (line) => lines.push(line),
        now: () => clock,
      }).then((done) => {
        result = done;
      });
      for (let k = 0; k < 20_000 && result === undefined; k += 1) {
        await act(async () => {
          jest.advanceTimersByTime(16);
        });
        clock += 16;
        for (const sleeper of sleeping.splice(0)) {
          if (sleeper.until <= clock) sleeper.wake();
          else sleeping.push(sleeper);
        }
      }
      await run;
      expect(lines).toContain('first-day: done');
      expect(result).toBe('done');
      // The goal was set as the sheet sets it: no reminder, the introduction finished.
      expect(store.getState().settings.onboardingCompleted).toBe(true);
      expect(store.getState().settings.reminders.dailyEnabled).toBe(false);
    } finally {
      jest.useRealTimers();
    }
    // A long test, not a slow one (D166): it renders the home and plays the whole first day, frame
    // by frame (16 ms a frame). 2 to 2.6 s on the work machine; it went past
    // Jest's default 5 s on GitHub's runner (CI of ccb6f3b8, the suite at 9.2 s). Thirty seconds
    // leave room for a runner four times slower without hiding a script that never ends (its loop
    // stops after 20 000 frames anyway).
  }, 30_000);

  it('moves its progress day by day through the drought, and « Passer » brings the goal (D155)', async () => {
    jest.useFakeTimers();
    try {
      await openFirstDay();
      const handle = getHandle<FirstDayHandle>('first-day');
      const tick = async (ms: number) => {
        await act(async () => {
          jest.advanceTimersByTime(ms);
        });
      };
      await act(async () => handle?.touchEarth());
      for (let k = 0; k < 400 && handle?.phase() !== 'lake'; k += 1) await tick(16);
      expect(handle?.phase()).toBe('lake');
      await act(async () => handle?.hold(1));
      await act(async () => handle?.move(30));
      await act(async () => handle?.release());
      expect(handle?.phase()).toBe('drying');
      const seen = new Set<string>();
      for (let k = 0; k < 3; k += 1) {
        seen.add(handle?.progress?.() ?? '');
        await tick(200);
      }
      // A key that changes as the days pass: the hunt waits while it does.
      expect(seen.size).toBeGreaterThan(1);
      expect([...seen].every((key) => key.startsWith('drying:'))).toBe(true);
      await act(async () => handle?.skip());
      expect(handle?.phase()).toBe('goal');
    } finally {
      jest.useRealTimers();
    }
  });
});
