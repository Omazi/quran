import { Image } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { notificationShapes as N } from '../tokens';
import { useColors, useElevation } from '../use-colors';
import { AppText } from './app-text';

/** The app's icon, as the system draws it at the leading edge of a notification. */
const APP_ICON: number = require('../../../assets/images/icon.png');

export interface NotificationPreviewProps {
  /** The title of the notification, word for word. */
  title: string;
  /** Its body, word for word. */
  body: string;
  /** When it arrives, as the notification's corner says it ("20:30"). */
  time: string;
  /**
   * What VoiceOver says before the words, to tell an example from a real notification (« Aperçu
   * de la notification »). The notification is one element: label, title, body, time.
   */
  accessibilityPrefix: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * A notification of the app drawn as iOS shows it on the lock screen (notifications.md › Anatomy):
 * the icon, the title and the time on one line (the title on two when it is long), the body
 * under them, on the translucent surface of the first launch's preview. The words are never written here: they are the notification's own,
 * built by the same code that schedules it (D100: « mot pour mot »). Its body wraps instead of
 * being cut, so the larger text sizes keep every word (typography.md › Supporting Dynamic Type).
 */
export function NotificationPreview({
  title,
  body,
  time,
  accessibilityPrefix,
  style,
  testID,
}: NotificationPreviewProps) {
  const colors = useColors();
  const shadow = useElevation('floating');
  return (
    <View
      accessible
      accessibilityLabel={`${accessibilityPrefix}. ${title}. ${body} ${time}`}
      style={[
        styles.card,
        {
          backgroundColor: colors.notificationSurface,
          borderColor: colors.notificationEdge,
          boxShadow: shadow,
        },
        style,
      ]}
      testID={testID}
    >
      <Image source={APP_ICON} style={styles.icon} accessible={false} />
      <View style={styles.text}>
        <View style={styles.top}>
          {/* The title wraps rather than be cut (D110, audit A to Z 71; typography.md › Supporting
              Dynamic Type): an example of the words must show them all. */}
          <AppText variant="subheadEmphasized" color="heading" style={styles.title}>
            {title}
          </AppText>
          <AppText variant="footnote" color="muted">
            {time}
          </AppText>
        </View>
        <AppText variant="subhead" color="heading">
          {body}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: N.gap,
    padding: N.padding,
    borderRadius: N.radius,
    borderWidth: StyleSheet.hairlineWidth,
  },
  icon: { width: N.icon, height: N.icon, borderRadius: N.iconRadius },
  text: { flex: 1, minWidth: 0 },
  top: { flexDirection: 'row', alignItems: 'baseline', gap: N.gap },
  title: { flex: 1 },
});
