import {
  addNotificationResponseReceivedListener,
  clearLastNotificationResponse,
  DEFAULT_ACTION_IDENTIFIER,
  getLastNotificationResponseAsync,
  type NotificationResponse,
} from 'expo-notifications';

import { isNotificationTarget, targetOfAction } from '@/domain/reminders';

import type { NotificationTap, SubscribeToNotificationTaps } from './types';

/**
 * The tap in a response: on the notification itself, or on one of its actions (« Lire
 * maintenant », « Voir mon jardin »), which leads through the same routes. Null for something
 * the app did not schedule or an action that is not one of its own.
 */
export function tapOf(response: NotificationResponse): NotificationTap | null {
  const { request } = response.notification;
  const target: unknown = request.content.data?.target;
  if (!isNotificationTarget(target)) return null;
  const key = `${request.identifier}@${response.notification.date}`;
  const action = response.actionIdentifier;
  if (action === DEFAULT_ACTION_IDENTIFIER) return { key, target };
  const actionTarget = targetOfAction(target, action);
  return actionTarget === null ? null : { key: `${key}@${action}`, target: actionTarget };
}

/**
 * Taps on the notifications of the app: those that come while it runs, and the one that opened
 * it. A tap that both ways report is handled once.
 */
export const subscribeToExpoNotificationTaps: SubscribeToNotificationTaps = (onTap) => {
  let isActive = true;
  const handled = new Set<string>();
  const handle = (response: NotificationResponse) => {
    const tap = tapOf(response);
    if (!isActive || tap === null || handled.has(tap.key)) return;
    handled.add(tap.key);
    onTap(tap);
  };

  const subscription = addNotificationResponseReceivedListener(handle);
  getLastNotificationResponseAsync().then(
    (response) => {
      if (response === null) return;
      handle(response);
      // Done with it: a later subscription (a remount) must not open the same page again.
      clearLastNotificationResponse();
    },
    () => {},
  );
  return () => {
    isActive = false;
    subscription.remove();
  };
};
