/**
 * What the presentation leaves in Réglages › Notifications (D118). « Me le rappeler » off on page 4
 * switches every kind of notification off: the day's reminder, the Friday one (Al-Kahf) and the
 * thirsty garden's. Nothing turns itself back on; the person switches on what they want, one by
 * one. « Me le rappeler » on changes nothing.
 */
import { act, fireEvent, screen, within } from '@testing-library/react-native';

import {
  createInertNotificationPermissions,
  type NotificationPermissions,
} from '@/data/notifications';
import { quranRepository } from '@/data/quran';
import type { MushafPage } from '@/domain/quran';
import { parseLocalDate } from '@/domain/shared/local-date';
import { NotificationsScreen } from '@/features/reminders/notifications-screen';
import { useNotificationSettings } from '@/features/reminders/use-notification-settings';
import { SettingsScreen, useSettings } from '@/features/settings';
import {
  createFixedDirection,
  renderWithStore,
} from '@/features/settings/test-support/render-with-store';
import { DEFAULT_REMINDERS, type AppStore } from '@/store';
import { resetDeviceConditions } from '@/ui/test-support/environment';

// The first day's goal sheet (D150) holds « Me le rappeler » since the four pages are gone.
import { GoalSheet } from '@/features/first-day/goal-sheet';

import { OnboardingScreen } from '../onboarding-screen';
import { FIRST_DAY_GOAL } from '../pages';
import { useOnboarding, type OnboardingDependencies } from '../use-onboarding';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-notifications', () =>
  jest
    .requireActual<typeof import('@/data/notifications/test-support/quiet-expo-notifications')>(
      '@/data/notifications/test-support/quiet-expo-notifications',
    )
    .loadQuietly(),
);
jest.mock('@/features/feedback', () => ({
  ...jest.requireActual('@/features/feedback'),
  playFeedback: jest.fn(),
  playHaptic: jest.fn(),
}));

const TODAY = parseLocalDate('2026-12-05'); // a Saturday
const NOW = new Date(2026, 11, 5, 9, 0);
const WINDOW = { x: 0, y: 0, width: 390, height: 844 };

let fatiha: MushafPage;
beforeAll(async () => {
  fatiha = await quranRepository.getPage(1);
});
afterEach(resetDeviceConditions);

function Flow(props: Omit<OnboardingDependencies, 'today'>) {
  const { model, actions } = useOnboarding({ ...props, today: TODAY });
  return <OnboardingScreen model={model} actions={actions} fatiha={fatiha} />;
}

/** The goal's sheet of the first day told by the home (D150), with the onboarding's own rules. */
function FirstDayGoal(props: Omit<OnboardingDependencies, 'today' | 'introduction'>) {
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
      isMotionReduced
      onTop={() => {}}
      onLeft={() => {}}
    />
  );
}

function Notifications({ notifications }: { notifications: NotificationPermissions }) {
  const { model, actions } = useNotificationSettings({
    notifications,
    openSystemSettings: () => {},
    openNight: () => {},
    clock: () => NOW,
    getTimeZone: () => 'Europe/Paris',
  });
  return <NotificationsScreen model={model} actions={actions} />;
}

function Settings({ notifications }: { notifications: NotificationPermissions }) {
  const { model, actions } = useSettings({
    notifications,
    direction: createFixedDirection(false).platform,
    confirm: jest.fn(),
    getDeviceLanguageCodes: () => ['fr'],
    openSystemSettings: () => {},
    openIntroduction: () => {},
  });
  return <SettingsScreen model={model} actions={actions} onOpenNotifications={() => {}} />;
}

/** The first day's goal (D150), « Créer mon jardin » pressed with « Me le rappeler » as given. */
async function finishPresentation(remind: boolean): Promise<AppStore> {
  const notifications = createInertNotificationPermissions({ status: 'granted' });
  const store = await renderWithStore(
    <FirstDayGoal notifications={notifications} onFinished={jest.fn()} />,
    { settings: { onboardingCompleted: false } },
  );
  if (!remind) {
    await fireEvent.press(screen.getByRole('button', { name: 'Me le rappeler' }));
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Sans rappel' }));
  }
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name: 'Créer mon jardin' }));
  });
  await screen.unmount();
  return store;
}

async function openNotifications(store: AppStore) {
  const notifications = createInertNotificationPermissions({ status: 'granted' });
  await renderWithStore(<Notifications notifications={notifications} />, { store });
}

describe('« Me le rappeler » switched off on the goal’s sheet', () => {
  it('switches every kind of notification off: the day, the Friday one and the thirsty garden', async () => {
    // The kinds are on until the person says otherwise (the first launch's defaults).
    expect(DEFAULT_REMINDERS).toMatchObject({
      dailyEnabled: true,
      fridayKahfEnabled: true,
      thirstyGardenEnabled: true,
    });
    const store = await finishPresentation(false);
    expect(store.getState().settings.reminders).toMatchObject({
      dailyEnabled: false,
      fridayKahfEnabled: false,
      thirstyGardenEnabled: false,
    });
  });

  it('leaves what is not a kind of notification as it was: the times, the night, the prayers', async () => {
    const store = await finishPresentation(false);
    const { reminders } = store.getState().settings;
    expect(reminders.fridayTime).toEqual(DEFAULT_REMINDERS.fridayTime);
    expect(reminders.quietHours).toEqual(DEFAULT_REMINDERS.quietHours);
    expect(reminders.prayerQuietEnabled).toBe(DEFAULT_REMINDERS.prayerQuietEnabled);
  });

  it('Réglages › Notifications says the truth: three switches off, no next notification, and why', async () => {
    const store = await finishPresentation(false);
    await openNotifications(store);
    expect(screen.getByRole('switch', { name: /^Rappel du jour/ })).not.toBeChecked();
    expect(screen.getByRole('switch', { name: /^Quand le jardin a soif/ })).not.toBeChecked();
    expect(screen.getByRole('switch', { name: /^Le vendredi/ })).not.toBeChecked();
    expect(screen.queryByTestId('notifications-next')).toBeNull();
    expect(
      screen.getByText('Sans rappel, l’appli ne t’envoie aucune notification.'),
    ).toBeOnTheScreen();
  });

  it('the Notifications row of Réglages says « Aucune »', async () => {
    const store = await finishPresentation(false);
    await renderWithStore(
      <Settings notifications={createInertNotificationPermissions({ status: 'granted' })} />,
      { store },
    );
    const row = screen.getByRole('button', { name: /^Notifications/ });
    expect(within(row).getByText('Aucune')).toBeOnTheScreen();
    expect(screen.queryByText(/Chaque soir/)).toBeNull();
    expect(screen.queryByText(/Le vendredi à/)).toBeNull();
  });

  it('nothing turns itself back on: the person switches on one kind, and only that one', async () => {
    const store = await finishPresentation(false);
    await openNotifications(store);
    await act(async () => {
      fireEvent.press(screen.getByRole('switch', { name: /^Le vendredi/ }));
    });
    expect(store.getState().settings.reminders).toMatchObject({
      dailyEnabled: false,
      fridayKahfEnabled: true,
      thirstyGardenEnabled: false,
    });
  });
});

describe('« Me le rappeler » left on', () => {
  it('changes nothing: the day, the Friday one and the thirsty garden stay on, at 20:30', async () => {
    const store = await finishPresentation(true);
    expect(store.getState().settings.reminders).toMatchObject({
      dailyEnabled: true,
      dailyTime: { hour: 20, minute: 30 },
      fridayKahfEnabled: true,
      thirstyGardenEnabled: true,
    });
  });

  it('Réglages › Notifications shows the next one, tonight at 20:30, and the row says it', async () => {
    const store = await finishPresentation(true);
    await openNotifications(store);
    expect(screen.getByRole('switch', { name: /^Rappel du jour/ })).toBeChecked();
    expect(screen.getByText('Ce soir à 20:30')).toBeOnTheScreen();
    await screen.unmount();
    await renderWithStore(
      <Settings notifications={createInertNotificationPermissions({ status: 'granted' })} />,
      { store },
    );
    expect(screen.getByText('Chaque soir à 20:30')).toBeOnTheScreen();
  });
});

/**
 * Réglages › Revoir la présentation, last page (D129): the same « Me le rappeler » as page 4, its
 * switch in the state of the person's own daily reminder; « Terminé » saves it as Réglages ›
 * Notifications would, and nothing else turns itself on or off.
 */
describe('« Me le rappeler » in Revoir la présentation', () => {
  const REPLAY_SETUP = 10;

  async function openReplay(reminders: Partial<typeof DEFAULT_REMINDERS>) {
    const notifications = createInertNotificationPermissions({ status: 'undetermined' });
    const request = jest.spyOn(notifications, 'request');
    const store = await renderWithStore(
      <Flow notifications={notifications} onFinished={jest.fn()} initialPageIndex={REPLAY_SETUP} />,
      {
        settings: {
          onboardingCompleted: true,
          reminders: { ...DEFAULT_REMINDERS, ...reminders },
        },
      },
    );
    await fireEvent(screen.getByTestId('onboarding'), 'layout', {
      nativeEvent: { layout: WINDOW },
    });
    await fireEvent(screen.getByTestId('onboarding-pager-pages'), 'layout', {
      nativeEvent: { layout: WINDOW },
    });
    return { store, request };
  }

  async function finishReplay() {
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Terminé' }));
    });
  }

  it('shows the switch, off when the daily reminder is off, with the note of page 4', async () => {
    await openReplay({ dailyEnabled: false });
    expect(screen.getByRole('switch', { name: 'Me le rappeler' })).toHaveProp('value', false);
    expect(screen.getByText('Sans rappel. Tu pourras l’activer dans Réglages.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Le soir' })).not.toBeSelected();
  });

  it('« Terminé » keeps an off reminder off: the replay turns nothing back on', async () => {
    const { store } = await openReplay({
      dailyEnabled: false,
      fridayKahfEnabled: true,
      thirstyGardenEnabled: false,
    });
    await finishReplay();
    expect(store.getState().settings.reminders).toMatchObject({
      dailyEnabled: false,
      fridayKahfEnabled: true,
      thirstyGardenEnabled: false,
    });
  });

  it('switched on there, the daily reminder is on, as Réglages › Notifications says', async () => {
    const { store, request } = await openReplay({ dailyEnabled: false });
    await fireEvent(screen.getByRole('switch', { name: 'Me le rappeler' }), 'valueChange', true);
    await finishReplay();
    expect(store.getState().settings.reminders.dailyEnabled).toBe(true);
    // The replay never brings the system's alert (D113: first launch only).
    expect(request).not.toHaveBeenCalled();
    await screen.unmount();
    await openNotifications(store);
    expect(screen.getByRole('switch', { name: /^Rappel du jour/ })).toBeChecked();
  });

  it('switched off there, only the daily reminder goes off, as its switch in Réglages', async () => {
    const { store } = await openReplay({
      dailyEnabled: true,
      fridayKahfEnabled: true,
      thirstyGardenEnabled: true,
    });
    expect(screen.getByRole('switch', { name: 'Me le rappeler' })).toHaveProp('value', true);
    await fireEvent(screen.getByRole('switch', { name: 'Me le rappeler' }), 'valueChange', false);
    await finishReplay();
    expect(store.getState().settings.reminders).toMatchObject({
      dailyEnabled: false,
      fridayKahfEnabled: true,
      thirstyGardenEnabled: true,
    });
  });
});
