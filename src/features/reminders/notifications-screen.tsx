import { StyleSheet } from 'react-native';

import { useGenderedTranslation } from '@/features/gender';
import { DEFAULT_REMINDERS } from '@/store';
import {
  AppText,
  Button,
  ContentRow,
  GroupedList,
  ListRow,
  ListSection,
  NotificationPreview,
  notificationShapes as N,
  Screen,
  spacing,
  SwitchRow,
  TimePickerRow,
} from '@/ui';

import { NotificationScene } from './notification-scene';
import type {
  NotificationSettingsActions,
  NotificationSettingsModel,
} from './use-notification-settings';

export interface NotificationsScreenProps {
  model: NotificationSettingsModel;
  actions: NotificationSettingsActions;
}

/**
 * Réglages › Notifications, as the validated mockup draws it (D100, renders/settings-full.png),
 * without « Tes proches » and « Khatma partagée », which wait for the server (the owner's rule:
 * nothing unfinished in a delivered version):
 * - at the top, the next notification word for word, on the sky of its hour with the garden;
 *   when the system blocks the notifications, the message and the way to its settings instead;
 * - « Ta lecture »: a switch per reminder with what it sends under it (toggles.md › Mobile: the
 *   switch in a list row), the time as a compact picker (pickers.md › Mobile);
 * - « Calme »: the night, opened on its own page (lists-and-tables.md › Mobile: a disclosure
 *   indicator to drill in), and the prayers;
 * - the phone's settings at the bottom (settings.md › System settings).
 * Every notification can be switched off here (managing-notifications.md › Sending marketing
 * notifications: settings within the app).
 */
export function NotificationsScreen({ model, actions }: NotificationsScreenProps) {
  const { t } = useGenderedTranslation('settings');
  const { reminders } = model;
  const notice = reminders.notice;
  return (
    <Screen background="canvas" hasScrollingList testID="notifications">
      <GroupedList appearance="garden" testID="notifications-list">
        {model.next === null ? null : (
          <ListSection isBare>
            <ContentRow isEdgeToEdge>
              <NextNotificationCard model={model} />
            </ContentRow>
          </ListSection>
        )}
        {notice === 'denied' || notice === 'not-asked' ? (
          <ListSection footer={t(`reminders.notice.${notice}`)}>
            {notice === 'denied' ? (
              <Button
                label={t('reminders.openSystemSettings')}
                variant="plain"
                onPress={actions.openSystemSettings}
                testID="open-system-settings"
              />
            ) : (
              <Button
                label={t('reminders.requestPermission')}
                variant="plain"
                onPress={actions.requestPermission}
                testID="request-notification-permission"
              />
            )}
          </ListSection>
        ) : null}
        <ListSection
          title={t('notifications.reading.title')}
          footer={
            notice === 'none-enabled'
              ? t('reminders.notice.none-enabled')
              : t('notifications.reading.footer')
          }
        >
          <SwitchRow
            label={t('notifications.reading.daily')}
            detail={t('notifications.reading.dailyDetail')}
            value={reminders.dailyEnabled}
            onChange={(dailyEnabled) => actions.change({ dailyEnabled })}
            testID="reminder-daily"
          />
          {reminders.dailyEnabled || reminders.thirstyGardenEnabled ? (
            <TimePickerRow
              label={t('notifications.reading.time')}
              value={reminders.dailyTime}
              onChange={(dailyTime) => actions.change({ dailyTime })}
              testID="reminder-daily-time"
            />
          ) : null}
          <SwitchRow
            label={t('notifications.reading.thirsty')}
            detail={t('notifications.reading.thirstyDetail')}
            value={reminders.thirstyGardenEnabled}
            onChange={(thirstyGardenEnabled) => actions.change({ thirstyGardenEnabled })}
            testID="reminder-thirsty-garden"
          />
          <SwitchRow
            label={t('notifications.reading.friday')}
            detail={t('notifications.reading.fridayDetail')}
            value={reminders.fridayKahfEnabled}
            onChange={(fridayKahfEnabled) => actions.change({ fridayKahfEnabled })}
            testID="reminder-friday-kahf"
          />
          {reminders.fridayKahfEnabled ? (
            <TimePickerRow
              label={t('notifications.reading.fridayTime')}
              value={reminders.fridayTime}
              onChange={(fridayTime) => actions.change({ fridayTime })}
              testID="reminder-friday-time"
            />
          ) : null}
        </ListSection>
        <ListSection title={t('notifications.calm.title')} footer={t('notifications.calm.footer')}>
          <ListRow
            label={t('notifications.calm.night')}
            value={model.night ?? t('notifications.calm.nightOff')}
            onPress={actions.openNight}
            testID="notifications-night"
          />
          <SwitchRow
            label={t('notifications.calm.prayers')}
            detail={t('notifications.calm.prayersDetail')}
            value={reminders.prayerQuietEnabled}
            onChange={(prayerQuietEnabled) => actions.change({ prayerQuietEnabled })}
            testID="notifications-prayers"
          />
        </ListSection>
        <ListSection>
          <ListRow
            label={t('notifications.phone')}
            onPress={actions.openSystemSettings}
            testID="notifications-phone-settings"
          />
        </ListSection>
      </GroupedList>
    </Screen>
  );
}

/**
 * The next notification on the sky of its hour (renders/settings.png): when it comes, over the
 * sky, the garden at the trailing side, and the notification under them, its own words.
 */
function NextNotificationCard({ model }: { model: NotificationSettingsModel }) {
  const { t } = useGenderedTranslation('settings');
  const next = model.next;
  if (next === null) return null;
  return (
    <NotificationScene
      moment={next.moment}
      garden={model.garden}
      placeholderName={t('notifications.gardenPlaceholder')}
      gardenStyle={styles.garden}
      style={styles.card}
      footer={
        <NotificationPreview
          title={next.title}
          body={next.body}
          time={next.time}
          accessibilityPrefix={`${t('notifications.previewLabel')}, ${next.when}`}
          style={styles.notification}
          testID="notifications-next"
        />
      }
    >
      <AppText variant="subheadEmphasized" color="heading" style={styles.when}>
        {next.when}
      </AppText>
    </NotificationScene>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: N.previewRadius },
  garden: {
    position: 'absolute',
    top: 0,
    end: 0,
    width: `${N.previewGardenShare * 100}%`,
    height: N.previewSky,
  },
  when: { minHeight: N.previewSky, padding: spacing.s4 },
  notification: { margin: spacing.s3, marginTop: -spacing.s4 },
});

export interface NightScreenProps {
  model: NotificationSettingsModel;
  actions: Pick<NotificationSettingsActions, 'change'>;
}

/** The night a person switches on again: the default one (D100: 22:00 to 07:00). */
const DEFAULT_NIGHT = DEFAULT_REMINDERS.quietHours;

/**
 * La nuit: on or off, and its two ends as compact time pickers (pickers.md › Mobile). A reminder
 * that falls inside waits for its end; the person's own times are never moved otherwise.
 */
export function NightScreen({ model, actions }: NightScreenProps) {
  const { t } = useGenderedTranslation('settings');
  const night = model.reminders.quietHours;
  return (
    <Screen background="canvas" hasScrollingList testID="notifications-night-page">
      <GroupedList appearance="garden">
        <ListSection footer={t('notifications.nightPage.footer')}>
          <SwitchRow
            label={t('notifications.calm.night')}
            value={night !== null}
            onChange={(isOn) => actions.change({ quietHours: isOn ? DEFAULT_NIGHT : null })}
            testID="night-switch"
          />
          {night === null ? null : (
            <TimePickerRow
              label={t('notifications.nightPage.from')}
              value={night.from}
              onChange={(from) => actions.change({ quietHours: { ...night, from } })}
              testID="night-from"
            />
          )}
          {night === null ? null : (
            <TimePickerRow
              label={t('notifications.nightPage.to')}
              value={night.to}
              onChange={(to) => actions.change({ quietHours: { ...night, to } })}
              testID="night-to"
            />
          )}
        </ListSection>
      </GroupedList>
    </Screen>
  );
}
