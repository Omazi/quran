/**
 * The iOS check's crash hunt, replayed with the worklets run as the UI runtime runs them (D71).
 *
 * The crash hunt walks the introduction calmly to its last page, then flicks it 30 times, 0.45 s
 * apart, two pages back and one forwards, through the pager's own begin / move / end called on the
 * UI thread (screen-check/auto-run.tsx). The app died there twice (D69, then after it), SIGABRT on
 * the main thread: a JavaScript error thrown inside a frame on the UI runtime, which a release
 * build does not survive. Under Jest the same run lived: Reanimated runs its web implementation,
 * where a worklet is the original closure.
 *
 * Here the real check-build driver drives the real screen, with every worklet rebuilt from its code
 * and its captured values (`ui/test-support/ui-runtime.ts`). Before D71 the run stopped on the
 * first flick that dragged the pages past the first one: the rubber band read `PROJECTED_PAGING`
 * in a default parameter, a name its worklet only unpacks after its parameters
 * (`ReferenceError`), the step after the last line the crash hunt wrote.
 */
import { act, fireEvent, screen } from '@testing-library/react-native';

import type { NotificationPermissions } from '@/data/notifications';
import { deviceFeedback } from '@/data/feedback';
import { quranRepository } from '@/data/quran';
import type { MushafPage } from '@/domain/quran';
import { parseLocalDate } from '@/domain/shared/local-date';
import { pagerDriver } from '@/features/screen-check/auto-run';
import { renderWithStore } from '@/features/settings/test-support/render-with-store';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import { OnboardingScreen } from '../onboarding-screen';
import { useOnboarding } from '../use-onboarding';

/** The lines the crash hunt writes to its progress file. */
const mockProgress: string[] = [];

jest.mock('react-native-reanimated', () =>
  jest.requireActual('@/ui/test-support/ui-runtime').reanimatedOnUiRuntime(),
);
jest.mock('react-native-worklets', () =>
  jest.requireActual('@/ui/test-support/ui-runtime').workletsOnUiRuntime(),
);

jest.mock('expo-file-system', () => {
  class File {
    exists = false;
    create() {}
    delete() {}
    writeSync(line: string) {
      mockProgress.push(line);
    }
  }
  return { File, Paths: { document: 'file:///documents' } };
});

jest.mock('expo-image', () => {
  const actual = jest.requireActual('expo-image');
  const { View } = jest.requireActual('react-native');
  function Image() {
    return <View />;
  }
  Image.loadAsync = actual.Image.loadAsync;
  Image.clearMemoryCache = async () => true;
  return { ...actual, Image };
});

jest.mock('expo-audio', () => ({
  setAudioModeAsync: async () => undefined,
  setIsAudioActiveAsync: async () => undefined,
  createAudioPlayer: () => ({
    volume: 1,
    seekTo: async () => undefined,
    play: () => undefined,
    remove: () => undefined,
  }),
}));

jest.mock('expo-haptics', () => {
  const felt = async () => undefined;
  return {
    selectionAsync: felt,
    impactAsync: felt,
    notificationAsync: felt,
    ImpactFeedbackStyle: { Light: 'light', Soft: 'soft', Medium: 'medium' },
    NotificationFeedbackType: { Success: 'success', Warning: 'warning' },
  };
});

const TODAY = parseLocalDate('2026-11-25');
const WINDOW = { x: 0, y: 0, width: 390, height: 844 };
const notifications: NotificationPermissions = {
  getStatus: async () => 'granted',
  request: async () => 'granted',
};
/** The crash hunt lasts about 35 s of its own clock: well within this. */
const RUN_LIMIT_MS = 90_000;

let fatiha: MushafPage;
let restoreFrames = () => undefined as void;

beforeAll(async () => {
  fatiha = await quranRepository.getPage(1);
  await deviceFeedback.prepare();
});
beforeEach(() => {
  jest.useFakeTimers();
  // A frame every 50 ms instead of 16: the same run for a third of the work.
  const spy = jest
    .spyOn(globalThis, 'requestAnimationFrame')
    .mockImplementation((callback) => Number(setTimeout(() => callback(performance.now()), 50)));
  restoreFrames = () => spy.mockRestore();
});
afterEach(async () => {
  restoreFrames();
  jest.useRealTimers();
  await resetDeviceConditions();
});

function Flow() {
  const { model, actions } = useOnboarding({
    notifications,
    onFinished: () => undefined,
    today: TODAY,
  });
  return (
    <OnboardingScreen model={model} actions={actions} fatiha={fatiha} renderDriver={pagerDriver} />
  );
}

const progress = () => mockProgress.join('');

describe('the crash hunt on the UI runtime (D71)', () => {
  it('walks the introduction and flicks it 30 times, past its first page, to the end', async () => {
    const thrown: string[] = [];
    const spy = jest.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      thrown.push(args.map(String).join(' '));
    });
    await renderWithStore(<Flow />, { settings: { onboardingCompleted: false } });
    await fireEvent(screen.getByTestId('onboarding'), 'layout', {
      nativeEvent: { layout: WINDOW },
    });
    await fireEvent(screen.getByTestId('onboarding-pager-pages'), 'layout', {
      nativeEvent: { layout: WINDOW },
    });
    for (let t = 0; t < RUN_LIMIT_MS && !progress().includes('flicks done'); t += 50) {
      await act(async () => {
        jest.advanceTimersByTime(50);
      });
    }
    spy.mockRestore();
    expect(thrown.filter((line) => /Error/.test(line))).toEqual([]);
    expect(progress()).toContain('pager: flick 30/30, page 1');
    expect(progress()).toContain('pager: flicks done');
  }, 300_000);
});
