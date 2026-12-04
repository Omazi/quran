import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { edgeVeils, type EdgeVeilBar } from '../tokens';
import { veilColor } from './glass-rim';

export interface EdgeVeilProps {
  /** The bar it lies under: its height and where it turns solid (`edgeVeils`). */
  bar: EdgeVeilBar;
  /** The ground it fades into, as a plain `#rrggbb` value: the page under the content. */
  color: string;
  /**
   * The veil's height, when the page measures the bar's room itself (a friend's garden, whose card
   * rests just above the tab bar and must never be veiled; D109). Defaults to the bar's token.
   */
  height?: number;
  /** Position only: by default it lies on the bottom edge of its parent. */
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * A veil from nothing to the page's own colour at the foot of a screen, under a floating bar of
 * glass (D106; audit-az mockup, `.edge-fade`): the words that scroll die out before they pass
 * under the glass, so the bar never reads over letters (liquid-glass.md › Review checklist, 6:
 * content fades where it meets a bar; scroll-views.md › Scroll edge effects). The glass keeps its
 * material: the veil is the content's ground, not a background painted for the bar (SKILLS.md,
 * deviation). Touches go through it and VoiceOver does not see it.
 */
export function EdgeVeil({ bar, color, height: measured, style, testID }: EdgeVeilProps) {
  const { solidFrom } = edgeVeils[bar];
  const height = measured ?? edgeVeils[bar].height;
  return (
    <View
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={testID}
      style={[
        styles.veil,
        {
          height,
          backgroundImage: `linear-gradient(180deg, ${veilColor(color, 0)} 0%, ${veilColor(color, 1)} ${Math.round(solidFrom * 100)}%)`,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  veil: { position: 'absolute', start: 0, end: 0, bottom: 0 },
});
