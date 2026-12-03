import { ScrollView, StyleSheet, View } from 'react-native';

import { GARDEN_PICTURE_ASPECT_RATIO } from '@/features/garden';
import { useGenderedTranslation } from '@/features/gender';
import {
  ActionButton,
  AppearanceScope,
  AppText,
  NotificationPreview,
  notificationShapes as N,
  spacing,
  layout,
  useColors,
  useElevation,
  useSafeInsets,
} from '@/ui';

import { NotificationScene, useNotificationSky } from './notification-scene';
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
  const moment = next?.moment ?? model.now;
  const sky = useNotificationSky(moment);
  return (
    <View style={styles.screen} testID="notification-ask">
      <NotificationScene
        moment={moment}
        garden={model.garden}
        placeholderName={t('ask.title')}
        gardenStyle={styles.garden}
        style={StyleSheet.absoluteFill}
      />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.s4, paddingBottom: insets.bottom + spacing.s4 },
        ]}
      >
        {next === null ? null : (
          // Over the sky, in the appearance its colours need (light words on a night sky).
          <AppearanceScope appearance={sky.appearance}>
            <View style={styles.top}>
              <NotificationPreview
                title={next.title}
                body={next.body}
                time={next.time}
                accessibilityPrefix={`${t('ask.previewLabel')}, ${next.when}`}
                testID="notification-ask-preview"
              />
              <AppText variant="subhead" color="heading" align="center">
                {t('ask.caption', { when: next.when })}
              </AppText>
            </View>
          </AppearanceScope>
        )}
        <View style={styles.spacer} />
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
          <AppText variant="footnote" color="muted" align="center">
            {t('ask.hint')}
          </AppText>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  garden: {
    position: 'absolute',
    start: `${((1 - N.askGardenShare) / 2) * 100}%`,
    width: `${N.askGardenShare * 100}%`,
    top: '30%',
    aspectRatio: GARDEN_PICTURE_ASPECT_RATIO,
  },
  content: { flexGrow: 1, paddingHorizontal: layout.screenMargin },
  top: { rowGap: spacing.s3 },
  spacer: { flexGrow: 1, minHeight: spacing.s12 },
  panel: {
    borderRadius: N.askPanelRadius,
    padding: N.askPanelPadding,
    rowGap: N.askGap,
  },
});
