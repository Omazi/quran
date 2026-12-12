/**
 * The goal of the first day told by the home (D150): the sheet that rises at its last moment
 * keeps the rules of the presentation's last page (D113, D118, D129): the reminder on in the
 * evening, the words before the alert, the alert only when it was never asked, nothing asked when
 * the reminder is off.
 */
import { act, fireEvent, screen } from '@testing-library/react-native';

import type { NotificationPermissions } from '@/data/notifications';
import { parseLocalDate } from '@/domain/shared/local-date';
import { FIRST_DAY_GOAL, useOnboarding, type OnboardingDependencies } from '@/features/onboarding';
import { renderWithStore } from '@/features/settings/test-support/render-with-store';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import { GoalSheet } from '../goal-sheet';

jest.mock('@/features/feedback', () => ({
  ...jest.requireActual('@/features/feedback'),
  playFeedback: jest.fn(),
  playHaptic: jest.fn(),
}));

const TODAY = parseLocalDate('2026-12-11');
const ON = 'Un seul rappel par jour. À 20:30, seulement si ton objectif du jour n’est pas atteint.';
const OFF = 'Sans rappel. Tu pourras l’activer dans Réglages.';

afterEach(resetDeviceConditions);

function Goal(props: Omit<OnboardingDependencies, 'today' | 'introduction'>) {
  const { model, actions } = useOnboarding({
    ...props,
    introduction: FIRST_DAY_GOAL,
    today: TODAY,
  });
  return (
    <GoalSheet
      model={model}
      actions={actions}
      appearance="light"
      isShown
      isMotionReduced={false}
      onTop={() => {}}
      onLeft={() => {}}
    />
  );
}

const asking = (status: 'undetermined' | 'granted'): NotificationPermissions => ({
  getStatus: jest.fn(async () => status),
  request: jest.fn(async () => 'granted' as const),
});

describe('the goal of the first day (D150)', () => {
  it('says its title, the pace in three months, its pages and its end', async () => {
    await renderWithStore(<Goal notifications={asking('undetermined')} onFinished={jest.fn()} />);
    expect(screen.getByRole('header', { name: 'Ton objectif du jour.' })).toBeOnTheScreen();
    expect(screen.getByText('7 pages par jour')).toBeOnTheScreen();
    expect(screen.getByText(/^fin le /)).toBeOnTheScreen();
  });

  it('has the reminder on, in the evening at 20:30, and says what it will do', async () => {
    await renderWithStore(<Goal notifications={asking('undetermined')} onFinished={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Me le rappeler' }).props.accessibilityValue).toEqual(
      {
        text: 'Le soir',
      },
    );
    expect(screen.getByText(ON)).toBeOnTheScreen();
  });

  it('says the time of the moment chosen, and where to turn it on once off', async () => {
    await renderWithStore(<Goal notifications={asking('undetermined')} onFinished={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Me le rappeler' }));
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Avant de dormir' }));
    expect(screen.getByText(/À 21:30/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Me le rappeler' }));
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Sans rappel' }));
    expect(screen.getByText(OFF)).toBeOnTheScreen();
  });

  it('asks the system right after « Créer mon jardin » when the reminder is on', async () => {
    const notifications = asking('undetermined');
    const onFinished = jest.fn();
    const store = await renderWithStore(
      <Goal notifications={notifications} onFinished={onFinished} />,
      {
        settings: { onboardingCompleted: false },
      },
    );
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Créer mon jardin' }));
    });
    expect(notifications.request).toHaveBeenCalledTimes(1);
    expect(onFinished).toHaveBeenCalledWith(expect.objectContaining({ isReplay: false }));
    expect(store.getState().settings.onboardingCompleted).toBe(true);
    expect(store.getState().settings.reminders.dailyEnabled).toBe(true);
  });

  it('asks nothing when the reminder is off, and saves it off', async () => {
    const notifications = asking('undetermined');
    const store = await renderWithStore(
      <Goal notifications={notifications} onFinished={jest.fn()} />,
      {
        settings: { onboardingCompleted: false },
      },
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Me le rappeler' }));
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Sans rappel' }));
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Créer mon jardin' }));
    });
    expect(notifications.getStatus).not.toHaveBeenCalled();
    expect(notifications.request).not.toHaveBeenCalled();
    expect(store.getState().settings.reminders.dailyEnabled).toBe(false);
  });

  it('asks nothing when the system was already asked', async () => {
    const notifications = asking('granted');
    await renderWithStore(<Goal notifications={notifications} onFinished={jest.fn()} />, {
      settings: { onboardingCompleted: false },
    });
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Créer mon jardin' }));
    });
    expect(notifications.request).not.toHaveBeenCalled();
  });
});
