import { ScrollView, StyleSheet, View } from 'react-native';

import { GARDEN_PICTURE_ASPECT_RATIO, GardenScene, mixHex } from '@/features/garden';
import { useGenderedTranslation } from '@/features/gender';
import {
  ActionButton,
  AppearanceScope,
  AppText,
  NotificationPreview,
  notificationShapes as N,
  SkyGradient,
  spacing,
  useColors,
  useElevation,
  useSafeInsets,
} from '@/ui';

import { useNotificationSky } from './notification-scene';
import type { NotificationAskActions, NotificationAskModel } from './use-notification-ask';

export interface NotificationAskScreenProps {
  model: NotificationAskModel;
  actions: NotificationAskActions;
}

/**
 * Before the system's alert (D100, renders/ask.png), right after « Créer mon jardin »: at the top
 * the notification the person will get tonight, word for word, with when it comes; the garden
 * under the sky of that hour; in the panel, what the reminder does, « Activer mon rappel », which
 * opens the system's alert, and « Pas maintenant », which does not (privacy.md › Pre-alert
 * screens: the button says it leads to the alert, by the hint under it; deviation in SKILLS.md
 * for the second button). The page scrolls at the largest text sizes.
 */
export function NotificationAskScreen({ model, actions }: NotificationAskScreenProps) {
  const { t } = useGenderedTranslation('notifications');
  const colors = useColors();
  const shadow = useElevation('floating');
  const insets = useSafeInsets();
  const next = model.next;
  const sky = useNotificationSky(next?.moment ?? model.now);
  return (
    <View style={styles.screen} testID="notification-ask">
      {/* The sky of the hour the reminder comes at, the home's own (D51). */}
      <SkyGradient
        top={sky.sky.top}
        mid={sky.sky.mid}
        low={sky.sky.low}
        bottom={mixHex(sky.sky.low, sky.sky.mid, SKY_FOOT)}
      />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.s4, paddingBottom: insets.bottom + spacing.s3 },
        ]}
      >
        {next === null ? null : (
          <View style={styles.top}>
            {/* The notification as the phone shows it, in the phone's appearance. */}
            <NotificationPreview
              title={next.title}
              body={next.body}
              time={next.time}
              accessibilityPrefix={`${t('ask.previewLabel')}, ${next.when}`}
              testID="notification-ask-preview"
            />
            {/* On the sky, in the appearance its colours need (light words on a night sky). */}
            <AppearanceScope appearance={sky.appearance}>
              <AppText variant="subhead" color="heading" align="center">
                {t('ask.caption', { when: next.when })}
              </AppText>
            </AppearanceScope>
          </View>
        )}
        {/* Today's garden between the notification and the panel, whole (renders/ask.png). */}
        <View
          style={styles.gardenRoom}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {model.garden === null ? null : (
            <View style={styles.garden}>
              <GardenScene state={model.garden} size="fill" />
            </View>
          )}
        </View>
        <View
          style={[styles.panel, { backgroundColor: colors.card, boxShadow: shadow }]}
          testID="notification-ask-panel"
        >
          <AppText variant="title1" color="heading" accessibilityRole="header">
            {t('ask.title')}
          </AppText>
          <AppText variant="body" color="muted">
            {model.text}
          </AppText>
          <View style={styles.buttons}>
            <ActionButton
              label={t('ask.enable')}
              accessibilityHint={t('ask.enableHint')}
              onPress={actions.enable}
              disabled={model.isAsking}
              testID="notification-ask-enable"
            />
            <ActionButton
              label={t('ask.later')}
              variant="plain"
              onPress={actions.later}
              disabled={model.isAsking}
              testID="notification-ask-later"
            />
          </View>
          <AppText variant="footnote" color="muted" align="center">
            {t('ask.hint')}
          </AppText>
        </View>
      </ScrollView>
    </View>
  );
}

/** The foot of the sky, a quarter of the way back to its middle, as the home sky. */
const SKY_FOOT = 0.25;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: N.askMargin },
  top: { rowGap: spacing.s3, paddingHorizontal: N.askTopInset },
  gardenRoom: { flexGrow: 1, justifyContent: 'center', minHeight: spacing.s12 },
  garden: {
    width: `${N.askGardenShare * 100}%`,
    alignSelf: 'center',
    aspectRatio: GARDEN_PICTURE_ASPECT_RATIO,
  },
  panel: {
    borderRadius: N.askPanelRadius,
    padding: N.askPanelPadding,
    rowGap: N.askGap,
  },
  buttons: { rowGap: spacing.s1 },
});
