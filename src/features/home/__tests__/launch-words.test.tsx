/**
 * The home's own words arrive only at the end of the entrance (D149): while the mist and the
 * descent are on the screen, nothing of the top or of the foot of the home is to be seen; they
 * come in a fade as the drop touches the fountain.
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

describe('the home’s words and the entrance (D149)', () => {
  it('are there as usual when no entrance is on the screen', async () => {
    await home();
    expect(opacityOf('home-top')).toBe(1);
    expect(opacityOf('home-dock')).toBe(1);
  });

  it('show nothing while the mist and the descent cover the screen', async () => {
    setLaunchArrival({ phase: 'held' });
    await home();
    expect(opacityOf('home-top')).toBe(0);
    expect(opacityOf('home-dock')).toBe(0);
  });

  it('come in the fade the entrance gives, and stay', async () => {
    setLaunchArrival({ phase: 'held' });
    await home();
    await act(async () => {
      setLaunchArrival({ phase: 'back', ms: 280 });
    });
    await act(async () => {
      jest.advanceTimersByTime(100);
    });
    const coming = opacityOf('home-top') ?? 0;
    expect(coming).toBeGreaterThan(0);
    expect(coming).toBeLessThan(1);
    await act(async () => {
      jest.advanceTimersByTime(300);
      setLaunchArrival({ phase: 'none' });
    });
    expect(opacityOf('home-top')).toBe(1);
    expect(opacityOf('home-dock')).toBe(1);
  });
});

describe('the check’s pictures of the arrival', () => {
  it('holds the words where the instant asked puts them', async () => {
    setLaunchArrival({ phase: 'held' });
    await home();
    await act(async () => {
      setLaunchArrival({ phase: 'back', ms: 280, stopAt: 0.4 });
    });
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(opacityOf('home-top')).toBeCloseTo(0.4, 5);
  });
});
