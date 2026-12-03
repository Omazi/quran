import { router } from 'expo-router';
import { Linking } from 'react-native';

import { deviceNotificationPermissions } from '@/data/notifications';
import { NotificationsScreen, useNotificationSettings } from '@/features/reminders';

/** Réglages › Notifications, opened from the settings (D100). */
export default function NotificationsRoute() {
  const { model, actions } = useNotificationSettings({
    notifications: deviceNotificationPermissions,
    openSystemSettings: () => {
      void Linking.openSettings();
    },
    openNight: () => router.push('/notifications-night'),
  });
  return <NotificationsScreen model={model} actions={actions} />;
}
