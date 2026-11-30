import type { ReactNode } from 'react';
import { StyleSheet, useColorScheme, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { layout, spacing, useSafeInsets } from '@/ui';
import { deepListeningShape } from '@/ui/listening-tokens';
import { appColors } from '@/ui/tokens';

import { DEEP_FOUND, DEEP_LISTENING } from '../config';
import { WaterRosette } from '../rosette/water-rosette';
import { DeepStage, deepRosetteFrame, useStageSize } from './deep-stage';

export interface ResultLayoutProps {
  /** The bar's title. */
  title: string;
  closeLabel: string;
  onClose: () => void;
  /** The result: its title and what it shows. */
  children: ReactNode;
  /** The buttons, kept at the bottom of the screen where "Arrêter" was. */
  actions: ReactNode;
  reducedMotion: boolean;
  testID: string;
}

/**
 * A result that has something to show (several places). It stays in the world of the listening
 * (D89): the deep water, the rosette now a still seal under the bar, the result under it, the
 * buttons at the bottom where « Arrêter » was. The result scrolls at the largest text sizes, so
 * nothing is cut (layout.md › Adaptability); the buttons stay in view.
 */
export function ResultLayout({
  title,
  closeLabel,
  onClose,
  children,
  actions,
  reducedMotion,
  testID,
}: ResultLayoutProps) {
  const { size, onLayout } = useStageSize();
  const insets = useSafeInsets();
  const level = useSharedValue(0);
  const water = useSharedValue(0);
  const listening = deepRosetteFrame(size.width, size.height);
  const sealRadius = listening.radius * DEEP_FOUND.sealShare;
  const sealHalf = (sealRadius * DEEP_LISTENING.box) / DEEP_LISTENING.units;
  const sealY = insets.top + deepListeningShape.barHeight + sealHalf;
  return (
    <DeepStage
      title={title}
      closeLabel={closeLabel}
      onClose={onClose}
      size={size}
      onLayout={onLayout}
      wordsTop={sealY + sealHalf + spacing.s2}
      testID={testID}
      rosette={
        <View style={{ transform: [{ translateY: sealY - listening.cy }] }}>
          <WaterRosette
            starRadius={sealRadius}
            level={level}
            found={water}
            reducedMotion={reducedMotion}
            testID="still-rosette"
          />
        </View>
      }
      foot={actions}
    >
      <View style={styles.content}>{children}</View>
    </DeepStage>
  );
}

/**
 * A fade from transparent to paper along the bottom edge of the scrolling content, so that a line
 * is not sliced by the band of the buttons but dissolves into it. The bar of the screen is not a
 * system bar, so the system's scroll edge effect does not apply; this is its approximation for a
 * custom bar: the content fades where it meets the controls, no solid background is painted
 * beneath them (layout.md › Visual hierarchy; scroll-views.md › Scroll edge effects; deviation
 * 60). It lets touches through and is hidden from screen readers. `edge="top"` draws the same
 * fade under a floating bar at the top of the screen, `height` its depth.
 */
export function ScrollEdgeFade({
  edge = 'bottom',
  height = spacing.xl,
}: {
  edge?: 'top' | 'bottom';
  height?: number;
} = {}) {
  // A gradient stop takes a plain colour string, not the system's dynamic colour: paper has one
  // value per appearance and no high-contrast variant, so the string is the same colour.
  const paper = appColors.paper[useColorScheme() === 'dark' ? 'dark' : 'light'];
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.fade, edge === 'top' ? styles.fadeTop : styles.fadeBottom, { height }]}
      testID={edge === 'top' ? 'scroll-edge-fade-top' : 'scroll-edge-fade'}
    >
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient
            id={`edge-${edge}`}
            x1="0"
            y1={edge === 'top' ? '1' : '0'}
            x2="0"
            y2={edge === 'top' ? '0' : '1'}
          >
            <Stop offset="0" stopColor={paper} stopOpacity={0} />
            <Stop offset="1" stopColor={paper} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#edge-${edge})`} />
      </Svg>
    </View>
  );
}

export interface ResultActionsProps {
  /** The one prominent button, when the result has a most likely next step. */
  primary?: ReactNode;
  /** Plain buttons, side by side; they stack when they do not fit. */
  plain: ReactNode;
}

/**
 * The buttons of a result, centred as "Arrêter" is: the most likely action in the prominent
 * style, alone on its line, then the plain ones (buttons.md › Style: style, not size, tells the
 * preferred choice; one prominent button per view).
 */
export function ResultActions({ primary, plain }: ResultActionsProps) {
  return (
    <View style={styles.actionStack}>
      {primary}
      <View style={styles.plainRow}>{plain}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  fade: { position: 'absolute', start: 0, end: 0 },
  fadeTop: { top: 0 },
  fadeBottom: { bottom: 0 },
  actionStack: { alignItems: 'center', gap: layout.controlGap },
  plainRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: spacing.lg,
    rowGap: layout.controlGap,
  },
});
