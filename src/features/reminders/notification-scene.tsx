import { useCallback, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { GardenState } from '@/domain/garden';
import { GardenScene, mixHex } from '@/features/garden';
import { useSkyChrome, type SkyChrome } from '@/features/home';
import { AppearanceScope, Placeholder, SkyGradient } from '@/ui';

/** The foot of the sky, a quarter of the way back to its middle, as the home sky. */
const SKY_FOOT = 0.25;

export interface NotificationSceneProps {
  /** When the notification arrives: the sky is the one of that hour, on the real sun (D51). */
  moment: Date;
  /** Today's garden; null shows the named placeholder (D12). */
  garden: GardenState | null;
  /** The name of the placeholder, when there is no garden to show. */
  placeholderName: string;
  /** Where the garden sits in the scene. */
  gardenStyle: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
  /** What lies over the sky, in the appearance its colours need (light words on a night sky). */
  children?: ReactNode;
  /**
   * What comes after, in the phone's own appearance: a notification is drawn as the phone shows
   * it, whatever the sky behind it.
   */
  footer?: ReactNode;
}

/** The sky of the hour a notification arrives at, and the appearance of what lies over it. */
export function useNotificationSky(moment: Date): SkyChrome {
  const time = moment.getTime();
  const clock = useCallback(() => new Date(time), [time]);
  return useSkyChrome(clock);
}

/**
 * The garden under the sky of the hour a notification arrives at (recommandation.md section 4:
 * « posée sur le ciel de son heure »): the home's own sky and garden picture, nothing drawn here.
 * Decorative: the notification over it says everything, so screen readers skip the scene.
 */
export function NotificationScene({
  moment,
  garden,
  placeholderName,
  gardenStyle,
  style,
  children,
  footer,
}: NotificationSceneProps) {
  const chrome = useNotificationSky(moment);
  return (
    <View style={[styles.scene, style]}>
      <SkyGradient
        top={chrome.sky.top}
        mid={chrome.sky.mid}
        low={chrome.sky.low}
        bottom={mixHex(chrome.sky.low, chrome.sky.mid, SKY_FOOT)}
      />
      <View
        style={gardenStyle}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {garden === null ? (
          <Placeholder name={placeholderName} />
        ) : (
          <GardenScene state={garden} size="fill" />
        )}
      </View>
      <AppearanceScope appearance={chrome.appearance}>{children}</AppearanceScope>
      {footer}
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { overflow: 'hidden' },
});
