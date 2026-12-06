/**
 * D122, point 6: in Arabic, page 8 put « أنت » on Mostapha's garden and « مصطفى » under yours. The
 * places are mirrored once by the layout (`friendsLayout`, `archipelagoLayout`); the gardens were
 * then set with `left`, which React Native mirrors again in right to left, while their labels
 * were moved by a translation, which it does not. The gardens came back to their French places,
 * the labels did not. The gardens to come of page 3 were set the same way, under a path mirrored
 * once. Every picture placed from the layout's numbers is now set as its label is: in a row as
 * wide as the screen (the same in both directions), moved by a translation.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet, type ViewStyle } from 'react-native';

import type { NotificationPermissions } from '@/data/notifications';
import { quranRepository } from '@/data/quran';
import type { MushafPage } from '@/domain/quran';
import { parseLocalDate } from '@/domain/shared/local-date';
import { renderWithStore } from '@/features/settings/test-support/render-with-store';
import { resetDeviceConditions, setDeviceConditions } from '@/ui/test-support/environment';

import { OnboardingScreen } from '../onboarding-screen';
import { ONBOARDING_PAGES, REPLAY } from '../pages';
import { archipelagoLayout, friendsLayout, stageLayout } from '../stage-layout';
import { useOnboarding, type OnboardingDependencies } from '../use-onboarding';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(async () => {}),
  notificationAsync: jest.fn(async () => {}),
  impactAsync: jest.fn(async () => {}),
  NotificationFeedbackType: { Success: 'success', Warning: 'warning' },
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
}));

const TODAY = parseLocalDate('2026-12-06');
const WINDOW = { x: 0, y: 0, width: 393, height: 852 };
const hidden = { includeHiddenElements: true };

let fatiha: MushafPage;
beforeAll(async () => {
  fatiha = await quranRepository.getPage(1);
});
afterEach(resetDeviceConditions);

function Flow(props: Omit<OnboardingDependencies, 'today'>) {
  const { model, actions } = useOnboarding({ introduction: REPLAY, ...props, today: TODAY });
  return <OnboardingScreen model={model} actions={actions} fatiha={fatiha} />;
}

async function openAt(index: number, rightToLeft: boolean) {
  setDeviceConditions({ rightToLeft });
  const notifications: NotificationPermissions = {
    getStatus: jest.fn(async () => 'undetermined' as const),
    request: jest.fn(async () => 'granted' as const),
  };
  await renderWithStore(
    <Flow notifications={notifications} onFinished={jest.fn()} initialPageIndex={index} />,
    { settings: { onboardingCompleted: true } },
  );
  await fireEvent(screen.getByTestId('onboarding'), 'layout', { nativeEvent: { layout: WINDOW } });
  await fireEvent(screen.getByTestId('onboarding-pager-pages'), 'layout', {
    nativeEvent: { layout: WINDOW },
  });
}

/**
 * Where a placed picture's middle stands from the screen's left edge, whatever the direction:
 * its row must be as wide as the screen and start at 0 (`left` is mirrored in right to left, a row
 * as wide as the screen is the same both ways), its translation is physical.
 */
function physicalCentre(testID: string): number {
  const row = screen.getByTestId(`${testID}-row`, hidden);
  const style = StyleSheet.flatten(row.props.style) as ViewStyle;
  expect(style.left).toBe(0);
  expect(style.width).toBe(WINDOW.width);
  expect(style.alignItems).toBe('center');
  const moves = (style.transform ?? []) as { translateX?: number }[];
  const translateX = moves.find((move) => move.translateX !== undefined)?.translateX ?? 0;
  return WINDOW.width / 2 + translateX;
}

const size = { width: WINDOW.width, height: WINDOW.height, top: 0, bottom: 0 };

describe('the gardens of the introduction are mirrored once in right to left (D122)', () => {
  it.each([false, true])(
    'keeps each garden of page 8 over its own label (right to left: %s)',
    async (rightToLeft) => {
      await openAt(
        ONBOARDING_PAGES.findIndex((page) => page.kind === 'friends'),
        rightToLeft,
      );
      const place = friendsLayout(stageLayout(size), 190, 40, rightToLeft);
      const you = physicalCentre('onboarding-friend-garden-you');
      const other = physicalCentre('onboarding-friend-garden-other');
      expect(you).toBeCloseTo(place.you.left + place.you.width / 2, 1);
      expect(other).toBeCloseTo(place.other.left + place.other.width / 2, 1);
      // The labels stand under their gardens.
      expect(physicalCentre('onboarding-friend-chip-you')).toBeCloseTo(you, 1);
      expect(physicalCentre('onboarding-friend-chip-other')).toBeCloseTo(other, 1);
      // In Arabic, yours is on the right, where one starts reading.
      if (rightToLeft) expect(you).toBeGreaterThan(other);
      else expect(you).toBeLessThan(other);
    },
  );

  it.each([false, true])(
    'sets the gardens to come of page 3 on their mirrored path (right to left: %s)',
    async (rightToLeft) => {
      const page = ONBOARDING_PAGES.findIndex((p) => p.caption?.kind === 'garden');
      await openAt(page, rightToLeft);
      const isles = archipelagoLayout(stageLayout(size), rightToLeft).isles;
      isles.forEach((isle, index) => {
        const testID = `onboarding-garden-to-come-${index + 2}`;
        if (screen.queryByTestId(testID, hidden) === null) return;
        expect(physicalCentre(testID)).toBeCloseTo(isle.left + isle.width / 2, 1);
      });
      expect(screen.queryAllByTestId(/^onboarding-garden-to-come-\d-row$/, hidden).length).toBe(
        isles.length,
      );
    },
  );
});
