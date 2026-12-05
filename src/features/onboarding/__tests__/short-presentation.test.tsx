/**
 * The short presentation of the first launch (D113): four pages, the garden touched on page 3,
 * « Me le rappeler » on page 4 and the system's alert asked only when it is on.
 */
import { act, fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { NotificationPermissions } from '@/data/notifications';
import { quranRepository } from '@/data/quran';
import type { MushafPage } from '@/domain/quran';
import { parseLocalDate } from '@/domain/shared/local-date';
import { playFeedback } from '@/features/feedback';
import { renderWithStore } from '@/features/settings/test-support/render-with-store';
import { resetDeviceConditions, setDeviceConditions } from '@/ui/test-support/environment';

import { STORY_MOTION } from '../config';
import { OnboardingScreen } from '../onboarding-screen';
import { useOnboarding, type OnboardingDependencies } from '../use-onboarding';

jest.mock('@/features/feedback', () => ({
  ...jest.requireActual('@/features/feedback'),
  playFeedback: jest.fn(),
  playHaptic: jest.fn(),
}));

const TODAY = parseLocalDate('2026-12-05');
const WINDOW = { x: 0, y: 0, width: 390, height: 844 };
const HIDDEN = { includeHiddenElements: true };

let fatiha: MushafPage;
beforeAll(async () => {
  fatiha = await quranRepository.getPage(1);
});
beforeEach(() => jest.mocked(playFeedback).mockClear());
afterEach(resetDeviceConditions);

function permissions(status: 'undetermined' | 'granted' = 'undetermined') {
  const notifications: NotificationPermissions = {
    getStatus: jest.fn(async () => status),
    request: jest.fn(async () => 'granted' as const),
  };
  return notifications;
}

function Flow(props: Omit<OnboardingDependencies, 'today'>) {
  const { model, actions } = useOnboarding({ ...props, today: TODAY });
  return <OnboardingScreen model={model} actions={actions} fatiha={fatiha} />;
}

async function open(options: { page?: number; notifications?: NotificationPermissions } = {}) {
  const onFinished = jest.fn();
  const notifications = options.notifications ?? permissions();
  const store = await renderWithStore(
    <Flow
      notifications={notifications}
      onFinished={onFinished}
      initialPageIndex={options.page ?? 0}
    />,
    { settings: { onboardingCompleted: false } },
  );
  await fireEvent(screen.getByTestId('onboarding'), 'layout', { nativeEvent: { layout: WINDOW } });
  await fireEvent(screen.getByTestId('onboarding-pager-pages'), 'layout', {
    nativeEvent: { layout: WINDOW },
  });
  return { store, onFinished, notifications };
}

async function step(actionName: 'increment' | 'decrement') {
  const line = screen.getByTestId('onboarding-pager-indicator', HIDDEN);
  await fireEvent(line, 'accessibilityAction', { nativeEvent: { actionName } });
}

/** Touches the dry garden of page 3, and lets the drop fall. */
async function touchGarden() {
  await fireEvent.press(screen.getByRole('button', { name: 'Jardin après 14 jours sans lecture' }));
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, STORY_MOTION.dropFallMs + 50));
  });
}

describe('four pages at the first launch (D113)', () => {
  it('turns four pages on a line of four steps', async () => {
    await open();
    expect(screen.getByTestId('onboarding-pager-indicator')).toHaveAccessibilityValue({
      text: 'Page 1 sur 4',
    });
    expect(screen.getByTestId('onboarding-pager-line', HIDDEN)).toHaveAccessibilityValue({
      now: 1,
      max: 4,
    });
    expect(screen.getByRole('header', { name: 'Une terre nue.' })).toBeOnTheScreen();
  });

  it('says the seven gardens on page 2, the complete garden at rest', async () => {
    await open({ page: 1 });
    expect(screen.getByRole('header', { name: 'Lis, et l’eau coule.' })).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Soixante hizb, et celui-ci est complet. Tu gardes son badge, puis le suivant commence. Il y en a sept.',
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('image', {
        name: 'Ton jardin complet. Derrière lui, six autres jardins à venir. Jardin 1 sur 7.',
      }),
    ).toBeOnTheScreen();
  });
});

describe('page 3: touch your garden', () => {
  it('names the dry garden as a button for VoiceOver, with what a touch does', async () => {
    await open({ page: 2 });
    expect(
      screen.getByRole('header', { name: 'Si tu arrêtes de lire, il se dessèche.' }),
    ).toBeOnTheScreen();
    const garden = screen.getByRole('button', { name: 'Jardin après 14 jours sans lecture' });
    expect(garden).toHaveProp('accessibilityHint', 'Touche ton jardin : une page suffit.');
    // The touch target is the whole garden: far more than 44 points.
    const box = StyleSheet.flatten(garden.props.style);
    expect(box.height).toBeGreaterThanOrEqual(44);
    // The line under the words says it too, once the drop waits.
    expect(screen.getByText('Touche ton jardin : une page suffit.', HIDDEN)).toBeTruthy();
  });

  it('brings the water back at the touch: the revival’s words, the splash, and no more button', async () => {
    await open({ page: 2 });
    await touchGarden();
    expect(
      screen.getByRole('header', {
        name: 'Une page suffit pour le faire revivre.',
      }),
    ).toBeOnTheScreen();
    expect(
      screen.getByText('Tes hizb lus restent acquis. Reprends, et l’eau revient.'),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('image', { name: 'Jardin qui revit après une page' }),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Jardin après 14 jours sans lecture' })).toBeNull();
    expect(jest.mocked(playFeedback).mock.calls).toContainEqual(['splash']);
  });

  it('brings the water back on the way to the goal when the garden was not touched', async () => {
    await open({ page: 2 });
    await step('increment');
    expect(screen.getByRole('header', { name: 'Ton objectif du jour.' })).toBeOnTheScreen();
    await step('decrement');
    expect(
      screen.getByRole('header', {
        name: 'Une page suffit pour le faire revivre.',
      }),
    ).toBeOnTheScreen();
  });

  it('with Reduce Motion, the water comes back at once, without a falling drop', async () => {
    setDeviceConditions({ reducedMotion: true });
    await open({ page: 2 });
    await fireEvent.press(
      screen.getByRole('button', { name: 'Jardin après 14 jours sans lecture' }),
    );
    expect(
      screen.getByRole('header', {
        name: 'Une page suffit pour le faire revivre.',
      }),
    ).toBeOnTheScreen();
  });
});

describe('page 4: the goal, and « Me le rappeler »', () => {
  const ON =
    'Un seul rappel par jour. À 20:30, seulement si ton objectif du jour n’est pas atteint.';
  const OFF = 'Sans rappel. Tu pourras l’activer dans Réglages.';

  it('has the reminder on, in the evening at 20:30, and says what it will do', async () => {
    await open({ page: 3 });
    const remind = screen.getByRole('switch', { name: 'Me le rappeler' });
    expect(remind).toHaveProp('value', true);
    expect(screen.getByText(ON)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Le soir' })).toBeSelected();
  });

  it('says the time of the moment chosen', async () => {
    await open({ page: 3 });
    await fireEvent.press(screen.getByRole('button', { name: 'Avant de dormir' }));
    expect(
      screen.getByText(
        'Un seul rappel par jour. À 21:30, seulement si ton objectif du jour n’est pas atteint.',
      ),
    ).toBeOnTheScreen();
  });

  it('switched off: no moment is chosen, the note says where to turn it on', async () => {
    await open({ page: 3 });
    await fireEvent(screen.getByRole('switch', { name: 'Me le rappeler' }), 'valueChange', false);
    expect(screen.getByText(OFF)).toBeOnTheScreen();
    expect(screen.queryByText(ON)).toBeNull();
    expect(screen.getByRole('button', { name: 'Le soir' })).not.toBeSelected();
    // A moment chosen turns the reminder back on.
    await fireEvent.press(screen.getByRole('button', { name: 'À midi' }));
    expect(screen.getByRole('switch', { name: 'Me le rappeler' })).toHaveProp('value', true);
    expect(
      screen.getByText(
        'Un seul rappel par jour. À 12:30, seulement si ton objectif du jour n’est pas atteint.',
      ),
    ).toBeOnTheScreen();
  });

  it('asks the system right after « Créer mon jardin » when the reminder is on', async () => {
    const { store, onFinished, notifications } = await open({ page: 3 });
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Créer mon jardin' }));
    });
    expect(notifications.request).toHaveBeenCalledTimes(1);
    expect(onFinished).toHaveBeenCalledWith(expect.objectContaining({ isReplay: false }));
    const { settings } = store.getState();
    expect(settings.reminders).toMatchObject({
      dailyEnabled: true,
      dailyTime: { hour: 20, minute: 30 },
    });
    expect(settings.onboardingCompleted).toBe(true);
    // « Tu lis l’arabe ? » was not asked: the reader keeps its default, the Arabic alone.
    expect(settings.phoneticDisplay).toBe('arabic');
    expect(settings.phoneticWordTap).toBe(false);
  });

  it('asks nothing when the reminder is off, and saves it off', async () => {
    const { store, onFinished, notifications } = await open({ page: 3 });
    await fireEvent(screen.getByRole('switch', { name: 'Me le rappeler' }), 'valueChange', false);
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Créer mon jardin' }));
    });
    expect(notifications.getStatus).not.toHaveBeenCalled();
    expect(notifications.request).not.toHaveBeenCalled();
    expect(onFinished).toHaveBeenCalledWith(expect.objectContaining({ isReplay: false }));
    expect(store.getState().settings.reminders.dailyEnabled).toBe(false);
  });

  it('asks nothing when the system was already asked', async () => {
    const granted = permissions('granted');
    await open({ page: 3, notifications: granted });
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Créer mon jardin' }));
    });
    expect(granted.request).not.toHaveBeenCalled();
  });
});
