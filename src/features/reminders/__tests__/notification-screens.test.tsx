/**
 * Réglages › Notifications, its night, and the screen before the system's alert (D100), as their
 * routes compose them, on a store of a first launch. The clock is fixed: Wednesday 2 December
 * 2026 at 09:00, Paris.
 */
import { act, fireEvent, screen } from '@testing-library/react-native';

import {
  createInertNotificationPermissions,
  type NotificationPermissions,
} from '@/data/notifications';
import { renderWithStore } from '@/features/settings/test-support/render-with-store';
import type { AppStore } from '@/store';

import { NotificationAskScreen } from '../notification-ask-screen';
import { NightScreen, NotificationsScreen } from '../notifications-screen';
import { useNotificationAsk } from '../use-notification-ask';
import { useNotificationSettings } from '../use-notification-settings';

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

const NOW = new Date(2026, 11, 2, 9, 0);
const clock = () => NOW;
const getTimeZone = () => 'Europe/Paris';

function Settings({
  notifications,
  openNight = () => {},
}: {
  notifications: NotificationPermissions;
  openNight?: () => void;
}) {
  const { model, actions } = useNotificationSettings({
    notifications,
    openSystemSettings: () => {},
    openNight,
    clock,
    getTimeZone,
  });
  return <NotificationsScreen model={model} actions={actions} />;
}

function Night() {
  const { model, actions } = useNotificationSettings({
    notifications: createInertNotificationPermissions({ status: 'granted' }),
    openSystemSettings: () => {},
    openNight: () => {},
    clock,
    getTimeZone,
  });
  return <NightScreen model={model} actions={actions} />;
}

function Ask({
  notifications,
  onDone,
}: {
  notifications: NotificationPermissions;
  onDone: () => void;
}) {
  const { model, actions } = useNotificationAsk({ notifications, onDone, clock, getTimeZone });
  return <NotificationAskScreen model={model} actions={actions} />;
}

describe('Réglages › Notifications', () => {
  it('shows the next notification at the top, word for word, with when it comes', async () => {
    await renderWithStore(
      <Settings notifications={createInertNotificationPermissions({ status: 'granted' })} />,
      { settings: { onboardingCompleted: true } },
    );
    const preview = screen.getByTestId('notifications-next');
    expect(preview.props.accessibilityLabel).toMatch(/^Prochaine notification, Ce soir à 20:30\./);
    expect(preview.props.accessibilityLabel).toContain('5 pages aujourd’hui.');
    expect(screen.getByText('Ce soir à 20:30')).toBeOnTheScreen();
  });

  it('has « Ta lecture » and « Calme », and nothing that waits for the server', async () => {
    await renderWithStore(
      <Settings notifications={createInertNotificationPermissions({ status: 'granted' })} />,
    );
    expect(screen.getByText('Ta lecture')).toBeOnTheScreen();
    expect(screen.getByText('Calme')).toBeOnTheScreen();
    expect(screen.getByText('Une seule notification sonne par jour : celle-ci.')).toBeOnTheScreen();
    expect(screen.getByRole('switch', { name: /^Autour des prières/ })).toBeOnTheScreen();
    expect(screen.queryByText('Tes proches')).toBeNull();
    expect(screen.queryByText('Khatma partagée')).toBeNull();
    expect(screen.queryByText('Prénoms des proches')).toBeNull();
  });

  it('says the night as a range and opens its page', async () => {
    const openNight = jest.fn();
    await renderWithStore(
      <Settings
        notifications={createInertNotificationPermissions({ status: 'granted' })}
        openNight={openNight}
      />,
    );
    fireEvent.press(screen.getByTestId('notifications-night'));
    expect(openNight).toHaveBeenCalledTimes(1);
    expect(screen.getByText('⁦22:00 – 07:00⁩')).toBeOnTheScreen();
  });

  it('renders with the controls of an iPhone (Expo UI): every control has its host', async () => {
    await renderWithStore(
      <Settings notifications={createInertNotificationPermissions({ status: 'granted' })} />,
      { onIOS: true },
    );
    expect(screen.getByTestId('notifications-list')).toBeOnTheScreen();
    expect(screen.getByTestId('notifications-next')).toBeOnTheScreen();
  });

  it('switches the prayers off', async () => {
    const store: AppStore = await renderWithStore(
      <Settings notifications={createInertNotificationPermissions({ status: 'granted' })} />,
    );
    await act(async () => {
      fireEvent.press(screen.getByRole('switch', { name: /^Autour des prières/ }));
    });
    expect(store.getState().settings.reminders.prayerQuietEnabled).toBe(false);
  });

  it('when the system blocks the notifications, says so at the top instead of the preview', async () => {
    await renderWithStore(
      <Settings notifications={createInertNotificationPermissions({ status: 'denied' })} />,
    );
    expect(
      await screen.findByText(/Les notifications de l’appli sont désactivées/),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId('notifications-next')).toBeNull();
  });
});

describe('La nuit', () => {
  it('switches the night off, and back on to 22:00 – 07:00', async () => {
    const store = await renderWithStore(<Night />);
    await act(async () => {
      fireEvent.press(screen.getByRole('switch', { name: 'La nuit' }));
    });
    expect(store.getState().settings.reminders.quietHours).toBeNull();
    expect(screen.queryByTestId('night-from')).toBeNull();
    await act(async () => {
      fireEvent.press(screen.getByRole('switch', { name: 'La nuit' }));
    });
    expect(store.getState().settings.reminders.quietHours).toEqual({
      from: { hour: 22, minute: 0 },
      to: { hour: 7, minute: 0 },
    });
  });
});

describe('before the system alert', () => {
  function permissions(): NotificationPermissions {
    return {
      getStatus: jest.fn(async () => 'undetermined' as const),
      request: jest.fn(async () => 'granted' as const),
    };
  }

  it("shows tonight's notification word for word, and what the reminder does", async () => {
    await renderWithStore(<Ask notifications={permissions()} onDone={() => {}} />, {
      settings: { onboardingCompleted: true },
    });
    expect(screen.getByText('Ce soir à 20:30, tu recevras ceci')).toBeOnTheScreen();
    expect(screen.getByTestId('notification-ask-preview').props.accessibilityLabel).toContain(
      '5 pages aujourd’hui. Commence à la première page.',
    );
    expect(screen.getByRole('header', { name: 'Un seul rappel par jour.' })).toBeOnTheScreen();
    expect(
      screen.getByText(
        'À 20:30, seulement si ton objectif du jour n’est pas atteint. Rien la nuit, rien autour des prières.',
      ),
    ).toBeOnTheScreen();
  });

  it('« Activer mon rappel » shows the system alert, then the garden', async () => {
    const notifications = permissions();
    const onDone = jest.fn();
    await renderWithStore(<Ask notifications={notifications} onDone={onDone} />);
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Activer mon rappel' }));
    });
    expect(notifications.request).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('« Pas maintenant » opens the garden without the alert', async () => {
    const notifications = permissions();
    const onDone = jest.fn();
    await renderWithStore(<Ask notifications={notifications} onDone={onDone} />);
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Pas maintenant' }));
    });
    expect(notifications.request).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('works in Arabic too, right to left, with the time in Latin digits', async () => {
    await renderWithStore(<Ask notifications={permissions()} onDone={() => {}} />, {
      language: 'ar',
    });
    expect(screen.getByText('الليلة عند 20:30 سيصلك هذا')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'تفعيل تذكيري' })).toBeOnTheScreen();
  });
});
