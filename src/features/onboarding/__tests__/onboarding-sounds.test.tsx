/**
 * The sounds of the introduction (audit of 27 November 2026, M2: `page` and `splash` were played
 * nowhere). A page that turns is the lightest sound of the palette with its selection tick; the
 * water that comes back to the dead garden is the splash of the validated mockup (« l’eau
 * revient », mockups-wow-v3, screens.js), played instead of the page sound.
 */
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import type { NotificationPermissions } from '@/data/notifications';
import { quranRepository } from '@/data/quran';
import type { MushafPage } from '@/domain/quran';
import { parseLocalDate } from '@/domain/shared/local-date';
import { playFeedback } from '@/features/feedback';
import { renderWithStore } from '@/features/settings/test-support/render-with-store';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import { STORY_MOTION } from '../config';
import { OnboardingScreen } from '../onboarding-screen';
import { ONBOARDING_PAGES, REPLAY } from '../pages';
import { useOnboarding, type OnboardingDependencies } from '../use-onboarding';

jest.mock('@/features/feedback', () => ({
  ...jest.requireActual('@/features/feedback'),
  playFeedback: jest.fn(),
}));

const TODAY = parseLocalDate('2026-11-25');
const WINDOW = { x: 0, y: 0, width: 390, height: 844 };
const DEAD = ONBOARDING_PAGES.findIndex((page) => page.id === 'drought');

let fatiha: MushafPage;
beforeAll(async () => {
  fatiha = await quranRepository.getPage(1);
});
beforeEach(() => jest.mocked(playFeedback).mockClear());
afterEach(resetDeviceConditions);

const notifications: NotificationPermissions = {
  getStatus: async () => 'granted',
  request: async () => 'granted',
};

function Flow(props: Omit<OnboardingDependencies, 'today'>) {
  const { model, actions } = useOnboarding({ introduction: REPLAY, ...props, today: TODAY });
  return <OnboardingScreen model={model} actions={actions} fatiha={fatiha} />;
}

async function open(page: number) {
  await renderWithStore(
    <Flow notifications={notifications} onFinished={jest.fn()} initialPageIndex={page} />,
    { settings: { onboardingCompleted: false } },
  );
  await fireEvent(screen.getByTestId('onboarding'), 'layout', { nativeEvent: { layout: WINDOW } });
  await fireEvent(screen.getByTestId('onboarding-pager-pages'), 'layout', {
    nativeEvent: { layout: WINDOW },
  });
}

async function step(actionName: 'increment' | 'decrement') {
  const dots = screen.getByTestId('onboarding-pager-indicator', { includeHiddenElements: true });
  await fireEvent(dots, 'accessibilityAction', { nativeEvent: { actionName } });
}

/** The sounds played, once the page has been the one chosen long enough to be heard. */
async function heard() {
  await waitFor(() => expect(playFeedback).toHaveBeenCalled());
  return jest.mocked(playFeedback).mock.calls;
}

describe('the sounds of the introduction', () => {
  it('plays the page sound as a page turns', async () => {
    await open(0);
    await step('increment');
    expect(await heard()).toEqual([['page']]);
  });

  it('plays the splash when the water comes back to the dead garden, and no page sound', async () => {
    expect(ONBOARDING_PAGES[DEAD + 1]?.id).toBe('revival');
    await open(DEAD);
    await step('increment');
    expect(await heard()).toEqual([['splash']]);
  });

  it('plays the page sound only, going back from the revival to the dead garden', async () => {
    await open(DEAD + 1);
    await step('decrement');
    expect(await heard()).toEqual([['page']]);
  });

  it('is silent on a page flicked through: only the page one stops on is heard, 150 ms after', async () => {
    await open(0);
    jest.useFakeTimers();
    try {
      await step('increment');
      await step('increment');
      await step('increment');
      expect(playFeedback).not.toHaveBeenCalled();
      await act(async () => {
        jest.advanceTimersByTime(STORY_MOTION.settledFeedbackMs - 1);
      });
      expect(playFeedback).not.toHaveBeenCalled();
      await act(async () => {
        jest.advanceTimersByTime(1);
      });
      expect(jest.mocked(playFeedback).mock.calls).toEqual([['page']]);
    } finally {
      jest.useRealTimers();
    }
  });
});
