/**
 * The owner flicking the introduction quickly back and forth (D66). The TestFlight of 31c4f54
 * closed on the iPhone 13 (4 GB) with no JavaScript error, within seconds of 25 fast swipes
 * (0.4 to 0.6 s apart) that followed 15 minutes in the background.
 *
 * This walks the real screen (the story clock, the stage, the sounds) through 50 fast page
 * changes and counts what could grow with them: the pictures mounted and the pictures ever shown
 * (each stays decoded in expo-image's memory cache, which has no limit of its own), the frame
 * callbacks, the timers, the sound players and the sounds and haptics played. Each must stay
 * bounded, and what is not a picture must come back to where it was.
 */
import { act, fireEvent, screen } from '@testing-library/react-native';

import type { NotificationPermissions } from '@/data/notifications';
import { deviceFeedback } from '@/data/feedback';
import { quranRepository } from '@/data/quran';
import type { MushafPage } from '@/domain/quran';
import { parseLocalDate } from '@/domain/shared/local-date';
import { renderWithStore } from '@/features/settings/test-support/render-with-store';
import type { PagerDrive } from '@/ui';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import { STORY_MOTION } from '../config';
import { OnboardingScreen } from '../onboarding-screen';
import { ONBOARDING_PAGES, REPLAY } from '../pages';
import { useOnboarding } from '../use-onboarding';

/** What the mocks below count. */
const mockCount = {
  /** The expo-image views mounted now, by picture. */
  mounted: new Map<string, number>(),
  /** Every picture an expo-image view has shown since the test started. */
  ever: new Set<string>(),
  frameCallbacksLive: 0,
  playersCreated: 0,
  playersRemoved: 0,
  sounds: 0,
  haptics: 0,
  cacheEmptied: 0,
  journal: [] as string[],
};

// Every expo-image view of the introduction, counted by the file it shows (under Jest an image's
// `require` is `{ testUri }`, the path of the file).
jest.mock('expo-image', () => {
  const actual = jest.requireActual('expo-image');
  const { useEffect } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  const keyOf = (source: unknown) =>
    typeof source === 'object' && source !== null && 'testUri' in source
      ? String((source as { testUri: unknown }).testUri)
      : String(source);
  function Image({ source }: { source: unknown }) {
    useEffect(() => {
      const key = keyOf(source);
      mockCount.mounted.set(key, (mockCount.mounted.get(key) ?? 0) + 1);
      mockCount.ever.add(key);
      return () => {
        const left = (mockCount.mounted.get(key) ?? 1) - 1;
        if (left === 0) mockCount.mounted.delete(key);
        else mockCount.mounted.set(key, left);
      };
    }, [source]);
    return <View />;
  }
  Image.loadAsync = actual.Image.loadAsync;
  Image.clearMemoryCache = async () => {
    mockCount.cacheEmptied += 1;
    return true;
  };
  return { ...actual, Image };
});

// The frame callbacks as the real hook registers them: once per effect, released by its cleanup.
jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual('react-native-reanimated');
  const { useEffect } = jest.requireActual('react');
  return {
    __esModule: true,
    ...actual,
    default: actual.default,
    useFrameCallback: (callback: (frame: unknown) => void, autostart?: boolean) => {
      useEffect(() => {
        mockCount.frameCallbacksLive += 1;
        return () => {
          mockCount.frameCallbacksLive -= 1;
        };
      }, [callback]);
      return actual.useFrameCallback(callback, autostart);
    },
  };
});

jest.mock('@/features/diagnostics', () => ({
  ...jest.requireActual('@/features/diagnostics'),
  noteNative: (line: string) => mockCount.journal.push(line),
}));

jest.mock('expo-audio', () => ({
  setAudioModeAsync: async () => undefined,
  setIsAudioActiveAsync: async () => undefined,
  createAudioPlayer: () => {
    mockCount.playersCreated += 1;
    return {
      volume: 1,
      seekTo: async () => undefined,
      play: () => {
        mockCount.sounds += 1;
      },
      remove: () => {
        mockCount.playersRemoved += 1;
      },
    };
  },
}));

jest.mock('expo-haptics', () => {
  const felt = async () => {
    mockCount.haptics += 1;
  };
  return {
    selectionAsync: felt,
    impactAsync: felt,
    notificationAsync: felt,
    ImpactFeedbackStyle: { Light: 'light', Soft: 'soft', Medium: 'medium' },
    NotificationFeedbackType: { Success: 'success', Warning: 'warning' },
  };
});

// The project compiles without Node's type definitions: the functions needed are typed here.
const { readFileSync } = jest.requireActual<{ readFileSync: (path: string) => Uint8Array }>(
  'node:fs',
);
const { resolve } = jest.requireActual<{ resolve: (...segments: string[]) => string }>('node:path');

/** The pixel size of a WebP file, from its header (VP8X, VP8L or VP8). */
function webpPixels(path: string): { width: number; height: number } {
  const bytes = readFileSync(path);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunk = String.fromCharCode(...bytes.subarray(12, 16));
  const u24 = (at: number) => view.getUint16(at, true) + (view.getUint8(at + 2) << 16);
  if (chunk === 'VP8X') return { width: 1 + u24(24), height: 1 + u24(27) };
  if (chunk === 'VP8L') {
    const bits = view.getUint32(21, true);
    return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) };
  }
  if (chunk === 'VP8 ') {
    return { width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
  }
  throw new Error(`${path} is not a WebP file this test can read`);
}

const REPO = resolve(expect.getState().testPath ?? '', '../../../../..');
/**
 * Decoded bytes of a picture, 4 bytes a pixel as iOS keeps it, from the file it was read from.
 * The app's icon on the reminders page (a PNG) is not a picture of the stage: left out.
 */
function decodedBytes(key: string): number {
  const at = key.indexOf('assets/');
  if (at < 0) throw new Error(`not a file of the app: ${key}`);
  const path = resolve(REPO, key.slice(at));
  if (!path.endsWith('.webp')) return 0;
  const { width, height } = webpPixels(path);
  return width * height * 4;
}
const megabytes = (keys: Iterable<string>) =>
  [...keys].reduce((sum, key) => sum + decodedBytes(key), 0) / 1e6;

const TODAY = parseLocalDate('2026-11-25');
const WINDOW = { x: 0, y: 0, width: 390, height: 844 };
const notifications: NotificationPermissions = {
  getStatus: async () => 'granted',
  request: async () => 'granted',
};

/**
 * The most the pictures mounted at once may decode to, and all the pictures the introduction
 * showed during the flicks (expo-image's memory cache keeps each one until it is cleared).
 * Measured on main before D66, with the full-size pictures (1170 × 816): 21 distinct pictures
 * mounted at once, 80 MB (the whole growing garden, flicked forwards before the scene arrived),
 * and 31 shown, 118 MB. With the introduction's own pictures (828 × 577): 40 MB and 59 MB.
 */
const MOUNTED_BUDGET_MB = 42;
const EVER_BUDGET_MB = 64;

/** The fast flicks: 0.45 s apart, three pages forwards and two back, over the whole flow. */
const FLICKS = 50;
const FLICK_GAP_MS = 450;

let fatiha: MushafPage;
const driven: { drive?: PagerDrive } = {};
let restoreFrames = () => undefined as void;

beforeAll(async () => {
  fatiha = await quranRepository.getPage(1);
  await deviceFeedback.prepare();
});
beforeEach(() => {
  jest.useFakeTimers();
  // A frame every 50 ms instead of 16: the same story for a third of the work.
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
    // The eleven pages (Réglages › Revoir la présentation): this test walks them.
    introduction: REPLAY,
    notifications,
    onFinished: () => undefined,
    today: TODAY,
  });
  return (
    <OnboardingScreen
      model={model}
      actions={actions}
      fatiha={fatiha}
      renderDriver={(drive) => {
        driven.drive = drive;
        return null;
      }}
    />
  );
}

const wait = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
};

async function open() {
  await renderWithStore(<Flow />, { settings: { onboardingCompleted: false } });
  await fireEvent(screen.getByTestId('onboarding'), 'layout', { nativeEvent: { layout: WINDOW } });
  await fireEvent(screen.getByTestId('onboarding-pager-pages'), 'layout', {
    nativeEvent: { layout: WINDOW },
  });
  await wait(3000);
}

/** One quick flick, a page forwards (`+1`) or back (`-1`), as the finger gives it to the pager. */
async function flick(direction: 1 | -1) {
  const drive = driven.drive;
  if (drive === undefined) throw new Error('the pager gave no drive');
  await act(async () => {
    drive.begin();
    drive.move(-direction * 90);
    drive.end(-direction * 1200, false);
  });
}

const page = () => driven.drive?.page ?? -1;

describe('fifty fast flicks back and forth on the introduction (D66)', () => {
  it('keeps the pictures, the frame callbacks, the timers, the players and the sounds bounded', async () => {
    await open();
    const restingPictures = megabytes(mockCount.mounted.keys());
    const baseline = {
      frameCallbacks: mockCount.frameCallbacksLive,
      timers: jest.getTimerCount(),
      players: mockCount.playersCreated - mockCount.playersRemoved,
    };
    const soundsBefore = mockCount.sounds;
    const hapticsBefore = mockCount.haptics;
    // The palette, prepared once for the whole app.
    expect(baseline.players).toBe(10);

    let peakMounted = 0;
    let peakFrameCallbacks = 0;
    let peakTimers = 0;
    const pattern = [1, 1, 1, -1, -1] as const;
    for (let k = 0; k < FLICKS; k += 1) {
      let direction: 1 | -1 = pattern[k % pattern.length] ?? 1;
      if (page() >= ONBOARDING_PAGES.length - 1) direction = -1;
      if (page() <= 0) direction = 1;
      await flick(direction);
      await wait(FLICK_GAP_MS);
      peakMounted = Math.max(peakMounted, megabytes(mockCount.mounted.keys()));
      peakFrameCallbacks = Math.max(peakFrameCallbacks, mockCount.frameCallbacksLive);
      peakTimers = Math.max(peakTimers, jest.getTimerCount());
    }
    const flicked = {
      sounds: mockCount.sounds - soundsBefore,
      haptics: mockCount.haptics - hapticsBefore,
    };
    const everDuringFlicks = megabytes(mockCount.ever);

    // Back to the first page, calmly, and let everything settle there.
    while (page() > 0) {
      await flick(-1);
      await wait(1200);
    }
    // Five seconds, frame by frame: the garden lets go of what it kept a few pictures per frame
    // once the pages rest (D69).
    for (let t = 0; t < 5000; t += 50) await wait(50);

    // The pictures: never more than the budget at once, and all of them together under the other.
    expect(peakMounted).toBeLessThanOrEqual(MOUNTED_BUDGET_MB);
    expect(everDuringFlicks).toBeLessThanOrEqual(EVER_BUDGET_MB);
    // Resting again on the first page: the first page's pictures, as before the flicks, less the
    // first drop's mirage (its moment ended at the first touch).
    expect(megabytes(mockCount.mounted.keys())).toBeLessThan(restingPictures);

    // The frame callbacks: registered again as the stage renders, never more than a few alive.
    expect(peakFrameCallbacks).toBeLessThanOrEqual(baseline.frameCallbacks + 1);
    expect(mockCount.frameCallbacksLive).toBe(baseline.frameCallbacks);
    // The timers (the frames, the settled page's sound): back to where they were.
    expect(jest.getTimerCount()).toBeLessThanOrEqual(baseline.timers);
    expect(peakTimers).toBeLessThan(1000);

    // The sound players: the palette's ten, made once; none per page, none released.
    expect(mockCount.playersCreated).toBe(10);
    expect(mockCount.playersRemoved).toBe(0);
    // One page sound and one tick per page one rests on (the flicks are 0.45 s apart, longer than
    // the 150 ms a page must stay chosen): never more than one per flick, plus the first drop's
    // plop and its two touches, once, at the first touch.
    expect(STORY_MOTION.settledFeedbackMs).toBeLessThan(FLICK_GAP_MS);
    expect(flicked.sounds).toBeLessThanOrEqual(FLICKS + 1);
    expect(flicked.haptics).toBeLessThanOrEqual(FLICKS + 2);
  }, 300_000);

  it('plays nothing for pages flicked through within 150 ms: only the page one stops on', async () => {
    await open();
    const sounds = mockCount.sounds;
    const haptics = mockCount.haptics;
    for (const direction of [1, 1, -1, 1, 1, -1, 1] as const) {
      await flick(direction);
      await wait(60);
    }
    await wait(STORY_MOTION.settledFeedbackMs + 50);
    expect(page()).toBe(3);
    expect(mockCount.sounds - sounds).toBe(1);
    expect(mockCount.haptics - haptics).toBe(1);
  }, 120_000);

  it('writes the pictures mounted and the sound players to the journal every fifth page rested on', async () => {
    await open();
    mockCount.journal.length = 0;
    for (const direction of [1, 1, 1, -1, 1, 1, -1, -1, 1, 1] as const) {
      await flick(direction);
      await wait(FLICK_GAP_MS);
    }
    const lines = mockCount.journal.filter((line) => line.startsWith('intro: '));
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(
      /^intro: settle \d+ on page \d+, \d+ pictures mounted \(~\d+ MB decoded\), 10 sound players$/,
    );
    // The count is the introduction's own: what the views mounted now show.
    const shown = Number(/, (\d+) pictures/.exec(lines[1] ?? '')?.[1]);
    const webp = [...mockCount.mounted.keys()].filter((key) => key.endsWith('.webp'));
    expect(shown).toBe(webp.length);
  }, 120_000);

  it('empties expo-image’s memory cache when the introduction goes, once', async () => {
    await open();
    const before = mockCount.cacheEmptied;
    await screen.unmount();
    expect(mockCount.cacheEmptied).toBe(before + 1);
  }, 60_000);
});
