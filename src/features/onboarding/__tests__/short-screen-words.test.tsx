/**
 * D122, point 3: at 320 × 568 points (an iPhone SE with display zoom), « Touche ton jardin : une
 * page suffit. » was written over the end of page 3's words. Measured, the words rise above it and
 * the garden gives way.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet, type ViewStyle } from 'react-native';

import type { NotificationPermissions } from '@/data/notifications';
import { quranRepository } from '@/data/quran';
import type { MushafPage } from '@/domain/quran';
import { parseLocalDate } from '@/domain/shared/local-date';
import { renderWithStore } from '@/features/settings/test-support/render-with-store';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import { OnboardingScreen } from '../onboarding-screen';
import { FIRST_LAUNCH, FIRST_LAUNCH_PAGES, ONBOARDING_PAGES, REPLAY } from '../pages';
import { indicatorTop, stageLayout } from '../stage-layout';
import { voiceStoryLayout as L } from '@/ui';
import { useOnboarding, type OnboardingDependencies } from '../use-onboarding';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(async () => {}),
  notificationAsync: jest.fn(async () => {}),
  impactAsync: jest.fn(async () => {}),
  NotificationFeedbackType: { Success: 'success', Warning: 'warning' },
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
}));

const TODAY = parseLocalDate('2026-12-06');
const WINDOW = { x: 0, y: 0, width: 320, height: 568 };
const hidden = { includeHiddenElements: true };
/** Page 3's words at 320 points wide: two lines of title, four of text. */
const WORDS = 170;

let fatiha: MushafPage;
beforeAll(async () => {
  fatiha = await quranRepository.getPage(1);
});
afterEach(resetDeviceConditions);

function Flow(props: Omit<OnboardingDependencies, 'today'>) {
  const { model, actions } = useOnboarding({ introduction: FIRST_LAUNCH, ...props, today: TODAY });
  return <OnboardingScreen model={model} actions={actions} fatiha={fatiha} />;
}

const styleOf = (testID: string): ViewStyle =>
  StyleSheet.flatten(screen.getByTestId(testID, hidden).props.style) as ViewStyle;

it('lifts page 3’s words above « Touche ton jardin » on a 320 × 568 screen', async () => {
  const notifications: NotificationPermissions = {
    getStatus: jest.fn(async () => 'undetermined' as const),
    request: jest.fn(async () => 'granted' as const),
  };
  const index = FIRST_LAUNCH_PAGES.findIndex((page) => page.revived !== undefined);
  const page = FIRST_LAUNCH_PAGES[index];
  await renderWithStore(
    <Flow notifications={notifications} onFinished={jest.fn()} initialPageIndex={index} />,
  );
  await fireEvent(screen.getByTestId('onboarding'), 'layout', { nativeEvent: { layout: WINDOW } });
  await fireEvent(screen.getByTestId('onboarding-pager-pages'), 'layout', {
    nativeEvent: { layout: WINDOW },
  });
  await fireEvent(screen.getByTestId(`onboarding-copy-${page?.id}-words`, hidden), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 288, height: WORDS } },
  });
  const words = styleOf(`onboarding-copy-${page?.id}`);
  const hint = styleOf('onboarding-touch-hint');
  expect(Number(words.top) + WORDS).toBeLessThanOrEqual(Number(hint.top));
});

function Replay(props: Omit<OnboardingDependencies, 'today'>) {
  const { model, actions } = useOnboarding({ introduction: REPLAY, ...props, today: TODAY });
  return <OnboardingScreen model={model} actions={actions} fatiha={fatiha} />;
}

// D122, point 3: at 320 × 568, the voice page's words ran off the bottom of the screen (the page
// of the mushaf cannot shrink under 17 points). They now stop above the indicator and scroll.
it('lets the voice page’s words scroll above the indicator when they cannot fit', async () => {
  const notifications: NotificationPermissions = {
    getStatus: jest.fn(async () => 'undetermined' as const),
    request: jest.fn(async () => 'granted' as const),
  };
  const index = ONBOARDING_PAGES.findIndex((page) => page.kind === 'voice');
  await renderWithStore(
    <Replay notifications={notifications} onFinished={jest.fn()} initialPageIndex={index} />,
    { settings: { onboardingCompleted: true } },
  );
  await fireEvent(screen.getByTestId('onboarding'), 'layout', { nativeEvent: { layout: WINDOW } });
  await fireEvent(screen.getByTestId('onboarding-pager-pages'), 'layout', {
    nativeEvent: { layout: WINDOW },
  });
  await fireEvent(screen.getByTestId('onboarding-copy-voice-words', hidden), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 288, height: 200 } },
  });
  const scroll = () => screen.getByTestId('onboarding-copy-voice-scroll', hidden);
  const words = styleOf('onboarding-copy-voice');
  const lowest =
    indicatorTop(stageLayout({ width: 320, height: 568, top: 0, bottom: 0 })) -
    L.copyAboveIndicator;
  expect(Number(words.top) + Number(words.maxHeight)).toBeLessThanOrEqual(lowest + 1e-6);
  expect(scroll()).toBeTruthy();
});

// D122, point 3: « Tu lis l'arabe ? » at 320 and 375 points wide: its last answer ran under the
// indicator, its note out of the screen. Its page scrolls: its end now stops above the indicator.
it('ends « Tu lis l’arabe ? » above the indicator, so that its last answer can be reached', async () => {
  const notifications: NotificationPermissions = {
    getStatus: jest.fn(async () => 'undetermined' as const),
    request: jest.fn(async () => 'granted' as const),
  };
  const index = ONBOARDING_PAGES.findIndex((page) => page.kind === 'phonetics');
  await renderWithStore(
    <Replay notifications={notifications} onFinished={jest.fn()} initialPageIndex={index} />,
    { settings: { onboardingCompleted: true } },
  );
  await fireEvent(screen.getByTestId('onboarding'), 'layout', { nativeEvent: { layout: WINDOW } });
  await fireEvent(screen.getByTestId('onboarding-pager-pages'), 'layout', {
    nativeEvent: { layout: WINDOW },
  });
  const scroll = screen.getByTestId('onboarding-reads-arabic-scroll', hidden);
  const content = StyleSheet.flatten(scroll.props.contentContainerStyle) as ViewStyle;
  const stage = stageLayout({ width: 320, height: 568, top: 0, bottom: 0 });
  expect(Number(content.paddingBottom)).toBeGreaterThanOrEqual(
    568 - indicatorTop(stage) + L.copyAboveIndicator,
  );
  // It bounces only when it scrolls, as any scroll view (scroll-views.md › Best practices).
  expect(scroll.props.alwaysBounceVertical).toBe(false);
});
