/**
 * The sounds of the introduction (audit of 27 November 2026, M2: `page` and `splash` were played
 * nowhere). A page that turns is the lightest sound of the palette with its selection tick; the
 * water that comes back to the dead garden is the splash of the validated mockup (« l’eau
 * revient », mockups-wow-v3, screens.js), played instead of the page sound.
 */
import { fireEvent, screen } from '@testing-library/react-native';

import type { NotificationPermissions } from '@/data/notifications';
import { quranRepository } from '@/data/quran';
import type { MushafPage } from '@/domain/quran';
import { parseLocalDate } from '@/domain/shared/local-date';
import { playFeedback } from '@/features/feedback';
import { renderWithStore } from '@/features/settings/test-support/render-with-store';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import { OnboardingScreen } from '../onboarding-screen';
import { ONBOARDING_PAGES } from '../pages';
import { useOnboarding, type OnboardingDependencies } from '../use-onboarding';

jest.mock('@/features/feedback', () => ({
  ...jest.requireActual('@/features/feedback'),
  playFeedback: jest.fn(),
}));

const TODAY = parseLocalDate('2026-11-25');
const WINDOW = { x: 0, y: 0, width: 390, height: 844 };
const DEAD = ONBOARDING_PAGES.findIndex((page) => page.id === 'dead');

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
  const { model, actions } = useOnboarding({ ...props, today: TODAY });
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

describe('the sounds of the introduction', () => {
  it('plays the page sound as a page turns', async () => {
    await open(0);
    await step('increment');
    expect(playFeedback).toHaveBeenCalledTimes(1);
    expect(playFeedback).toHaveBeenCalledWith('page');
  });

  it('plays the splash when the water comes back to the dead garden, and no page sound', async () => {
    expect(ONBOARDING_PAGES[DEAD + 1]?.id).toBe('revival');
    await open(DEAD);
    await step('increment');
    expect(jest.mocked(playFeedback).mock.calls).toEqual([['splash']]);
  });

  it('plays the page sound only, going back from the revival to the dead garden', async () => {
    await open(DEAD + 1);
    await step('decrement');
    expect(jest.mocked(playFeedback).mock.calls).toEqual([['page']]);
  });
});
