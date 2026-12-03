import { router } from 'expo-router';
import { Linking } from 'react-native';

import { deviceNotificationPermissions } from '@/data/notifications';
import { NightScreen, useNotificationSettings } from '@/features/reminders';

/** Réglages › Notifications › La nuit (D100). */
export default function NotificationsNightRoute() {
  const { model, actions } = useNotificationSettings({
    notifications: deviceNotificationPermissions,
    openSystemSettings: () => {
      void Linking.openSettings();
    },
    openNight: () => router.push('/notifications-night'),
  });
  return <NightScreen model={model} actions={actions} />;
}
