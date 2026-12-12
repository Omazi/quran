/**
 * D122, points 2 and 7: the sheet of « Ton objectif du jour » (the first launch's page 4) as the
 * validated mockup draws it (`presentation-courte/avant-apres/apres-page4-fr.jpg`, proto app.css
 * `.sheet`). It was 90 points taller: on an iPhone SE it hid the garden, at 320 points wide its
 * title left the screen. « Me le rappeler » was small and grey, and its switch 12 points above it:
 * React Native puts an iOS switch at the top of its row (`alignSelf: 'flex-start'`, Switch.js),
 * whatever the row's `alignItems` says.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native';

import type { NotificationPermissions } from '@/data/notifications';
import { quranRepository } from '@/data/quran';
import type { MushafPage } from '@/domain/quran';
import { parseLocalDate } from '@/domain/shared/local-date';
import { renderWithStore } from '@/features/settings/test-support/render-with-store';
import { textStyles, voiceStoryLayout as L } from '@/ui';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import { OnboardingScreen } from '../onboarding-screen';
// The four pages are gone (D150): the same sheet ends Réglages › Revoir la présentation.
import { ONBOARDING_PAGES, REPLAY } from '../pages';
import { stageLayout } from '../stage-layout';
import { useOnboarding, type OnboardingDependencies } from '../use-onboarding';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(async () => {}),
  notificationAsync: jest.fn(async () => {}),
  impactAsync: jest.fn(async () => {}),
  NotificationFeedbackType: { Success: 'success', Warning: 'warning' },
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
}));

const TODAY = parseLocalDate('2026-12-06');
const LAST = ONBOARDING_PAGES.length - 1;

let fatiha: MushafPage;
beforeAll(async () => {
  fatiha = await quranRepository.getPage(1);
});
afterEach(resetDeviceConditions);

function Flow(props: Omit<OnboardingDependencies, 'today'>) {
  const { model, actions } = useOnboarding({ introduction: REPLAY, ...props, today: TODAY });
  return <OnboardingScreen model={model} actions={actions} fatiha={fatiha} />;
}

async function openLastPage(window: { width: number; height: number }) {
  const notifications: NotificationPermissions = {
    getStatus: jest.fn(async () => 'undetermined' as const),
    request: jest.fn(async () => 'granted' as const),
  };
  await renderWithStore(
    <Flow notifications={notifications} onFinished={jest.fn()} initialPageIndex={LAST} />,
  );
  const layout = { x: 0, y: 0, ...window };
  await fireEvent(screen.getByTestId('onboarding'), 'layout', { nativeEvent: { layout } });
  await fireEvent(screen.getByTestId('onboarding-pager-pages'), 'layout', {
    nativeEvent: { layout },
  });
}

const style = (testID: string): ViewStyle & TextStyle =>
  StyleSheet.flatten(screen.getByTestId(testID, { includeHiddenElements: true }).props.style);

describe('« Me le rappeler » and its switch (D122, point 7)', () => {
  it('centres the switch on the row of its label', async () => {
    await openLastPage({ width: 393, height: 852 });
    expect(style('onboarding-remind').alignSelf).toBe('center');
  });

  it('writes the label as the mockup does: semibold, the ink of the words, at 15 points', async () => {
    await openLastPage({ width: 393, height: 852 });
    const label = StyleSheet.flatten(
      screen.getByText('Me le rappeler', { includeHiddenElements: true }).props.style,
    );
    expect(label.fontSize).toBe(textStyles.subhead.fontSize);
    expect(label.fontWeight).toBe('600');
    expect(style('onboarding-remind-row').minHeight).toBe(L.setupRemindHeight);
  });
});

describe('the sheet of the last page, at the mockup’s measures (D122, point 2)', () => {
  it('lays its moments 44 points tall, as the mockup', async () => {
    await openLastPage({ width: 393, height: 852 });
    const moment = screen.getByTestId('onboarding-moment-evening');
    const face = moment.children[0];
    if (face === undefined || typeof face === 'string') throw new Error('No face to the moment');
    expect(StyleSheet.flatten(face.props.style).minHeight).toBe(44);
  });

  it('keeps its whole content on the screen on an iPhone SE: no scrolling', async () => {
    await openLastPage({ width: 375, height: 667 });
    const room = stageLayout({ width: 375, height: 667, top: 0, bottom: 0 }).setupRoom;
    await fireEvent(screen.getByTestId('onboarding-setup-scroll'), 'contentSizeChange', 337, 527);
    expect(room).toBeGreaterThanOrEqual(527);
    expect(screen.getByTestId('onboarding-setup-scroll').props.scrollEnabled).toBe(false);
    expect(style('onboarding-setup').top).toBeCloseTo(667 - 8 - 527);
  });

  it('scrolls its content when it is taller than its room (320 points wide, display zoom)', async () => {
    await openLastPage({ width: 320, height: 568 });
    const room = stageLayout({ width: 320, height: 568, top: 0, bottom: 0 }).setupRoom;
    await fireEvent(
      screen.getByTestId('onboarding-setup-scroll'),
      'contentSizeChange',
      284,
      room + 120,
    );
    expect(screen.getByTestId('onboarding-setup-scroll').props.scrollEnabled).toBe(true);
    const sheet = style('onboarding-setup');
    // The title stays on the screen: the sheet keeps its room, under the garden's caption.
    expect(sheet.top).toBeCloseTo(568 - 8 - room);
    expect(sheet.maxHeight).toBe(room);
  });
});
