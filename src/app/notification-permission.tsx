import { Stack, useRouter } from 'expo-router';

import { deviceNotificationPermissions } from '@/data/notifications';
import { NotificationAskScreen, useNotificationAsk } from '@/features/reminders';

/**
 * Before the system's alert, right after « Créer mon jardin » at the first launch (D100). Either
 * button opens the garden with `?welcome=1`, as the introduction did; there is no way back.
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
