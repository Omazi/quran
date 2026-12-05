import { Stack, useRouter } from 'expo-router';

import { deviceNotificationPermissions } from '@/data/notifications';
import { NotificationAskScreen, useNotificationAsk } from '@/features/reminders';

/**
 * The screen before the system's alert (D100). Since D113 the first launch no longer opens it:
 * its last page says what the reminder will do and asks the alert itself. It stays for a later
 * ask (D100's « Un rappel demain ? » for whoever switched the reminder off, not built yet).
 * Either button opens the garden with `?welcome=1`; there is no way back.
 */
export default function NotificationPermissionRoute() {
  const router = useRouter();
  const { model, actions } = useNotificationAsk({
    notifications: deviceNotificationPermissions,
    onDone: () => router.replace({ pathname: '/(tabs)', params: { welcome: '1' } }),
  });
  return (
    <>
      <Stack.Screen options={{ headerShown: false, gestureEnabled: false, animation: 'fade' }} />
      <NotificationAskScreen model={model} actions={actions} />
    </>
  );
}
