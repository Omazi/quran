import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { scrollEdgeShade } from '../tokens';
import { useColorValues } from '../use-colors';
import { veilColor } from './glass-rim';

export interface SkyGradientProps {
  /** The sky of the hour, top to bottom (`skyStateAt`): plain `#rrggbb` values. */
  top: string;
  mid: string;
  low: string;
  bottom: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * The sky behind the home garden (maquette-wow `.sky-grad`): its gradient at 0, 46, 82 and 100 %.
 * A background only: screen readers skip it, touches go through.
 */
export function SkyGradient({ top, mid, low, bottom, style }: SkyGradientProps) {
  return (
    <View
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: low,
          backgroundImage: `linear-gradient(180deg, ${top} 0%, ${mid} 46%, ${low} 82%, ${bottom} 100%)`,
        },
        style,
      ]}
    />
  );
}

export interface ScrollEdgeVeilProps {
  appearance: 'light' | 'dark';
  /** The opacity of the veil at its edge; 0 draws nothing. */
  opacity: number;
  /** The edge it lies on: the top (the title, by default) or the bottom (the home's actions). */
  edge?: 'top' | 'bottom';
  /**
   * `glass` (default): the glass's tint, under dark words. `shade`: the deep blue under light words
   * at the top of a dawn, a sunset or a night (ui-award `.on-sky-light .veil-top`, D88).
   */
  tone?: 'glass' | 'shade';
  style?: StyleProp<ViewStyle>;
}

/**
 * A soft veil of the glass's tint at the top of the screen, fading to nothing, behind the status
 * bar and the title (or at its foot, under the home's actions): the scroll edge effect of status-bars.md › Best practices, made only as thick
 * as the sky of the hour needs for the words on it to be read.
 */
export function ScrollEdgeVeil({
  appearance,
  opacity,
  edge = 'top',
  tone = 'glass',
  style,
}: ScrollEdgeVeilProps) {
  const colors = useColorValues(appearance);
  if (opacity <= 0) return null;
  const base = tone === 'shade' ? scrollEdgeShade : colors.glassVeil;
  const solid = veilColor(base, opacity);
  const clear = veilColor(base, 0);
  return (
    <View
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[
        {
          backgroundImage: `linear-gradient(${edge === 'top' ? 180 : 0}deg, ${solid} 0%, ${solid} 62%, ${clear} 100%)`,
        },
        style,
      ]}
    />
  );
}
