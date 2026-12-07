/**
 * The day's words of the dock stay readable while the camera is close on the garden (D128). At
 * rest the island keeps 16 points away from the dock (« l'île entière », D75), and the foot veil
 * is only as thick as the sky of the hour needs (rapport 4.1). During the moment of a return
 * (the camera close on what grows, the drop, the growth), the island can pass under the words:
 * the D124 web frames show the « 6 » of « 6 pages sur 5 » on the island's brown side at 2.3 to
 * 2.9:1. While the camera is away, the foot veil thickens, with the header's own timing, to what
 * the words need on anything as dark as themselves (accessibility.md › Vision: 4.5:1).
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { getAnimatedStyle } from 'react-native-reanimated';

import { quranStructure } from '@/data/quran';
import { EMPTY_JOURNAL, recordPageRead } from '@/domain/khatm';
import { addDays, parseLocalDate } from '@/domain/shared/local-date';
import { mixHex, skyStateAt, type LivingGarden } from '@/features/garden';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { colorValuesFor } from '@/ui';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import { READING_HISTORY_CONFIG } from '../dev-preview/reading-histories';
import { buildHomeModel, type HomeActions, type HomeReadyModel } from '../home-model';
import { LivingHome } from '../living-home';
import { contrastRatio, skyBehind } from '../sky-contrast';
import { chromeOf } from '../use-sky-chrome';

jest.mock('../feedback-events', () => ({ playFeedback: jest.fn() }));

let living: LivingGarden | undefined;
jest.mock('@/features/garden', () => {
  const actual = jest.requireActual<typeof import('@/features/garden')>('@/features/garden');
  return {
    ...actual,
    GardenView3D: (props: { living?: LivingGarden }) => {
      living = props.living;
      return null;
    },
  };
});

/** The island's brown side under the « 6 », read on the D124 frames (median and darkest tenth). */
const ISLAND_SIDE = ['#8A6747', '#77583C', '#7A522F'];
const HOURS = [5.5, 7, 9, 12.5, 16, 18.5, 20, 23];

describe('the foot veil while the camera is close on the garden', () => {
  it.each(['light', 'dark'] as const)(
    'lets the day’s words read on the island’s side at every hour (%s)',
    (device) => {
      for (const hour of HOURS) {
        const chrome = chromeOf(skyStateAt(hour), device);
        const colors = colorValuesFor(chrome.appearance);
        const veiled = (behind: string) =>
          mixHex(
            mixHex(behind, colors.glassVeil, chrome.footVeil),
            colors.glassVeil,
            chrome.footVeilClose,
          );
        const under = [
          ...ISLAND_SIDE,
          colors.heading,
          ...skyBehind(chrome.sky, chrome.pageFoot).panel,
        ];
        for (const behind of under) {
          expect(contrastRatio(colors.heading, veiled(behind))).toBeGreaterThanOrEqual(4.5);
        }
      }
    },
  );

  it('adds nothing at rest: the foot veil of the sky alone, as before', () => {
    const chrome = chromeOf(skyStateAt(12.5), 'light');
    expect(chrome.footVeil).toBe(0);
    expect(chrome.footVeilClose).toBeGreaterThan(0);
  });
});

const TODAY = parseLocalDate('2026-12-05');

function readerOf(pages: number, today: number): HomeReadyModel {
  let journal = EMPTY_JOURNAL;
  for (let page = 1; page <= pages; page += 1) {
    journal = recordPageRead(journal, {
      page,
      date: page > pages - today ? TODAY : addDays(TODAY, -1),
    });
  }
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
/** Reanimated's reader of an animated style in Jest (typed for the web build, where it is empty). */
const animatedStyleOf = getAnimatedStyle as unknown as (view: unknown) => { opacity?: number };

beforeEach(async () => {
  jest.useFakeTimers();
  living = undefined;
  await showLanguage('fr');
});
afterEach(async () => {
  jest.useRealTimers();
  await resetDeviceConditions();
});

describe('the home, back from a page, while the camera is away', () => {
  it('thickens the foot veil while the camera is close, and thins it when it is back', async () => {
    await render(
      <LivingHome
        model={readerOf(6, 6)}
        actions={ACTIONS}
        today={TODAY}
        neighbours={{ status: 'signed-out' }}
        isFocused
        chrome={chromeOf(skyStateAt(12.5), 'light')}
        sunNotice={null}
        firstMomentsStorage={null}
      />,
    );
    await fireEvent(screen.getByTestId('home-dock', hidden), 'layout', {
      nativeEvent: { layout: { x: 0, y: 690, width: 393, height: 160 } },
    });
    const closeVeil = () =>
      animatedStyleOf(screen.getByTestId('home-foot-veil-close', hidden)).opacity;
    expect(closeVeil()).toBe(0);
    await act(async () => living?.onGlideChange?.(true));
    await act(async () => jest.advanceTimersByTime(1000));
    expect(closeVeil()).toBe(1);
    await act(async () => living?.onGlideChange?.(false));
    await act(async () => jest.advanceTimersByTime(1000));
    expect(closeVeil()).toBe(0);
  });
});
