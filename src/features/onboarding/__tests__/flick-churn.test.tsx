/**
 * The flicks that killed the app in the iOS check (D69). The crash hunt of CI run 46278043773
 * walked the introduction calmly to its last page, then flicked it 30 times, 0.45 s apart, two
 * pages back and one forwards (auto-run-script.ts, `flickPlan`). The process died at flick 25, on
 * page 3, with a native crash and 255 MB of memory, just after the journal said 19 pictures were
 * mounted at once. Each flick sends the scene elsewhere before it arrives (story-clock.ts): the
 * garden mounted every layer of the new walk in one commit and let them all go when the scene
 * arrived, then mounted the same native image views again one flick later.
 *
 * This walks the real screen (the story clock, the stage) through the same flicks and records
 * every mount and unmount of an expo-image view, with the frame it happened in. Its own file: the
 * first drop's moment of a screen opened after another test in the same file can stay unresolved
 * under Jest (its animation clock), and its mirage would be counted here.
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

import { INTRO_PICTURE_BYTES } from '../intro-pictures';
import { OnboardingScreen } from '../onboarding-screen';
import { ONBOARDING_PAGES, REPLAY } from '../pages';
import { MAX_PICTURE_MOUNTS_PER_FRAME } from '../stage/garden-stage';
import { useOnboarding } from '../use-onboarding';

/** What the expo-image mock below records. */
const mockImages = {
  /** The views mounted now, by picture. */
  mounted: new Map<string, number>(),
  /** Every mount and unmount, with the (fake) time it happened. */
  events: [] as { t: number; key: string; kind: 'mount' | 'unmount' }[],
};

// Every expo-image view, recorded by the file it shows (under Jest an image's `require` is
// `{ testUri }`, the path of the file).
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
      mockImages.mounted.set(key, (mockImages.mounted.get(key) ?? 0) + 1);
      mockImages.events.push({ t: Date.now(), key, kind: 'mount' });
      return () => {
        mockImages.events.push({ t: Date.now(), key, kind: 'unmount' });
        const left = (mockImages.mounted.get(key) ?? 1) - 1;
        if (left === 0) mockImages.mounted.delete(key);
        else mockImages.mounted.set(key, left);
      };
    }, [source]);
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

/**
 * Decoded megabytes of the garden pictures mounted now: every picture of the introduction is
 * 828 × 577 (intro-pictures.ts, D66); the app's icon on the reminders page is not one of them.
 */
const megabytes = (keys: Iterable<string>) =>
  ([...keys].filter((key) => key.endsWith('.webp')).length * INTRO_PICTURE_BYTES) / 1e6;

/** The most the pictures mounted at once may decode to (D66, fast-flick-stress.test.tsx). */
const MOUNTED_BUDGET_MB = 42;
const FLICK_GAP_MS = 450;

/** The iOS check's flicks (auto-run-script.ts, `FLICK_COUNT`). */
const CI_FLICKS = 30;
/** One frame of this test (requestAnimationFrame runs every 50 ms here). */
const FRAME_MS = 50;

/**
 * From the mounts and unmounts of the image views: how many mounted and let go in each frame, the
 * pictures both mounted and unmounted within one frame, and those mounted again within two flicks
 * of being let go.
 */
function churnOf(events: readonly { t: number; key: string; kind: 'mount' | 'unmount' }[]) {
  const mountsPerFrame = new Map<number, number>();
  const unmountsPerFrame = new Map<number, number>();
  const kinds = new Map<string, Set<string>>();
  const lastGone = new Map<string, number>();
  const remountedSoon: string[] = [];
  for (const event of events) {
    const frame = Math.floor(event.t / FRAME_MS);
    const name = event.key.slice(event.key.lastIndexOf('/') + 1);
    const inFrame = kinds.get(`${frame} ${name}`) ?? new Set<string>();
    inFrame.add(event.kind);
    kinds.set(`${frame} ${name}`, inFrame);
    if (event.kind === 'mount') {
      mountsPerFrame.set(frame, (mountsPerFrame.get(frame) ?? 0) + 1);
      const gone = lastGone.get(name);
      if (gone !== undefined && event.t - gone <= 2 * FLICK_GAP_MS) {
        remountedSoon.push(`${name} after ${event.t - gone} ms`);
      }
    } else {
      unmountsPerFrame.set(frame, (unmountsPerFrame.get(frame) ?? 0) + 1);
      lastGone.set(name, event.t);
    }
  }
  const churned = [...kinds.entries()]
    .filter(([, seen]) => seen.size === 2)
    .map(([frameAndName]) => frameAndName);
  return { mountsPerFrame, unmountsPerFrame, churned, remountedSoon };
}

let fatiha: MushafPage;
const driven: { drive?: PagerDrive } = {};
let restoreFrames = () => undefined as void;

const TODAY = parseLocalDate('2026-11-25');
const WINDOW = { x: 0, y: 0, width: 390, height: 844 };
const notifications: NotificationPermissions = {
  getStatus: async () => 'granted',
  request: async () => 'granted',
};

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

describe('the CI’s 30 flicks on the introduction (D69)', () => {
  it('mounts the garden in small steps and never churns a picture: the CI flicks that killed the app (D69)', async () => {
    // The iOS check's crash hunt (auto-run-script.ts, `flickPlan`): the calm walk to the last page,
    // then 30 flicks 0.45 s apart, two pages back and one forwards. Its process died at flick 25,
    // on page 3, just after 19 pictures were mounted at once (CI run 46278043773, D69): each flick
    // sends the scene elsewhere before it arrives, and every retarget mounted and unmounted whole
    // gardens of native image views within a few frames.
    await open();
    while (page() < ONBOARDING_PAGES.length - 1) {
      await flick(1);
      await wait(1300);
    }
    await wait(2500);
    mockImages.events.length = 0;
    const pattern = [-1, -1, 1] as const;
    let peakPictures = 0;
    for (let k = 0; k < CI_FLICKS; k += 1) {
      let direction: 1 | -1 = pattern[k % pattern.length] ?? -1;
      if (page() <= 0) direction = 1;
      await flick(direction);
      for (let t = 0; t < FLICK_GAP_MS; t += 50) {
        await wait(50);
        peakPictures = Math.max(peakPictures, megabytes(mockImages.mounted.keys()));
      }
    }
    const { mountsPerFrame, unmountsPerFrame, churned, remountedSoon } = churnOf(mockImages.events);
    // A few pictures per frame at most (one garden: its earth, still and flowing water), never a
    // whole growing garden in one commit (before D69: 12 mounted and 19 let go in one frame).
    expect(Math.max(0, ...mountsPerFrame.values())).toBeLessThanOrEqual(
      MAX_PICTURE_MOUNTS_PER_FRAME,
    );
    // Let go a few at a time too: at most the friends' six gardens once their page is left.
    expect(Math.max(0, ...unmountsPerFrame.values())).toBeLessThanOrEqual(6);
    // No picture mounted and unmounted in the same frame, nor let go and mounted again within two
    // flicks (before D69: 15 mounted again 0.45 s after they went): the native views of a garden
    // stay while the flicks go on.
    expect(churned).toEqual([]);
    expect(remountedSoon).toEqual([]);
    // And the memory budget of D66 still holds.
    expect(peakPictures).toBeLessThanOrEqual(MOUNTED_BUDGET_MB);
  }, 300_000);
});
