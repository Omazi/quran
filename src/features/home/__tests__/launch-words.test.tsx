/**
 * The home's own words arrive only at the end of the launch (D140, second round): while the
 * enluminated page is on the screen, nothing of the top or of the foot of the home is to be seen
 * through the opening water; they come in a fade as the camera settles.
 */
import { act, render, screen } from '@testing-library/react-native';
import { getAnimatedStyle } from 'react-native-reanimated';

import { quranStructure } from '@/data/quran';
import { EMPTY_JOURNAL, recordPageRead } from '@/domain/khatm';
import { parseLocalDate } from '@/domain/shared/local-date';
import { skyStateAt } from '@/features/garden';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { resetLaunchSession, setLaunchArrival } from '@/features/launch/launch-session';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import { READING_HISTORY_CONFIG } from '../dev-preview/reading-histories';
import { buildHomeModel, type HomeActions, type HomeReadyModel } from '../home-model';
import { LivingHome } from '../living-home';
import { chromeOf } from '../use-sky-chrome';

jest.mock('../feedback-events', () => ({ playFeedback: jest.fn() }));
jest.mock('@/features/garden', () => {
  const actual = jest.requireActual<typeof import('@/features/garden')>('@/features/garden');
  return { ...actual, GardenView3D: () => null };
});

const TODAY = parseLocalDate('2026-12-05');

function reader(): HomeReadyModel {
  let journal = EMPTY_JOURNAL;
  for (let page = 1; page <= 6; page += 1) journal = recordPageRead(journal, { page, date: TODAY });
  return buildHomeModel({
    journal,
    settings: {
      dailyGoalPages: 5,
      userSeed: READING_HISTORY_CONFIG.userSeed,
      lastOpenedPage: null,
      pauses: [],
    },
    today: TODAY,
    hizbPageRanges: quranStructure.hizbPageRanges(),
  });
}

const ACTIONS = {
  readAndWater: jest.fn(),
  retry: jest.fn(),
  openProfile: jest.fn(),
  openFriends: jest.fn(),
  openFriend: jest.fn(),
  startNewKhatma: jest.fn(),
  share: jest.fn(),
  dismissArrival: jest.fn(),
  recognize: jest.fn(),
} as unknown as HomeActions;

const hidden = { includeHiddenElements: true };
const opacityOf = (id: string) =>
  (getAnimatedStyle as unknown as (view: unknown) => { opacity?: number })(
    screen.getByTestId(id, hidden),
  ).opacity;

async function home() {
  await render(
    <LivingHome
      model={reader()}
      actions={ACTIONS}
      today={TODAY}
      neighbours={{ status: 'signed-out' }}
      isFocused
      chrome={chromeOf(skyStateAt(12.5), 'light')}
      sunNotice={null}
      firstMomentsStorage={null}
    />,
  );
}

beforeEach(async () => {
  jest.useFakeTimers();
  resetLaunchSession();
  await showLanguage('fr');
});
afterEach(async () => {
  jest.useRealTimers();
  resetLaunchSession();
  await resetDeviceConditions();
});

describe('the home’s words and the launch', () => {
  it('are there as usual when no launch is on the screen', async () => {
    await home();
    expect(opacityOf('home-top')).toBe(1);
    expect(opacityOf('home-dock')).toBe(1);
  });

  it('show nothing while the page still covers the screen', async () => {
    setLaunchArrival({ phase: 'held', at: { x: 0.66, y: 0.65 } });
    await home();
    expect(opacityOf('home-top')).toBe(0);
    expect(opacityOf('home-dock')).toBe(0);
  });

  it('come in a fade with the end of the camera’s step back, and stay', async () => {
    setLaunchArrival({ phase: 'held', at: { x: 0.66, y: 0.65 } });
    await home();
    await act(async () => {
      setLaunchArrival({ phase: 'back', ms: 600 });
    });
    await act(async () => {
      jest.advanceTimersByTime(260);
    });
    expect(opacityOf('home-top')).toBe(0);
    await act(async () => {
      jest.advanceTimersByTime(250);
    });
    const halfway = opacityOf('home-top') ?? 0;
    expect(halfway).toBeGreaterThan(0);
    expect(halfway).toBeLessThan(1);
    await act(async () => {
      jest.advanceTimersByTime(400);
      setLaunchArrival({ phase: 'none' });
    });
    expect(opacityOf('home-top')).toBe(1);
    expect(opacityOf('home-dock')).toBe(1);
  });
});

describe('the check’s pictures of the arrival', () => {
  it('holds the words where the instant asked puts them', async () => {
    setLaunchArrival({ phase: 'held', at: { x: 0.66, y: 0.65 } });
    await home();
    // 1.15 s of the launch: a quarter of the camera's way back, the words not yet there.
    await act(async () => {
      setLaunchArrival({ phase: 'back', ms: 600, stopAt: 0.25 });
    });
    expect(opacityOf('home-top')).toBe(0);
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(opacityOf('home-top')).toBe(0);
    // 1.5 s: most of the way, the words coming.
    await act(async () => {
      setLaunchArrival({ phase: 'none' });
      setLaunchArrival({ phase: 'held', at: { x: 0.66, y: 0.65 } });
      setLaunchArrival({ phase: 'back', ms: 600, stopAt: 0.833 });
    });
    const coming = opacityOf('home-top') ?? 0;
    expect(coming).toBeGreaterThan(0.3);
    expect(coming).toBeLessThan(1);
  });
});
