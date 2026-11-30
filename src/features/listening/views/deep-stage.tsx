import { useState, type ReactNode } from 'react';
import {
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from 'react-native';

import {
  AppearanceScope,
  AppText,
  GlassCloseButton,
  layout,
  spacing,
  useColors,
  useSafeInsets,
} from '@/ui';
import { deepListeningShape } from '@/ui/listening-tokens';

import { DEEP_LISTENING } from '../config';
import { DeepWater } from './deep-water';

/** Where the rosette is on a screen of this size: its centre and the radius of its outer star. */
export function deepRosetteFrame(width: number, height: number): { cy: number; radius: number } {
  return {
    cy: height * DEEP_LISTENING.rosetteCentre,
    radius: Math.min(
      DEEP_LISTENING.starReach,
      width * DEEP_LISTENING.starReachOfWidth,
      height * DEEP_LISTENING.starReachOfHeight,
    ),
  };
}

/** The size of the stage: the window's at first, so the first frame is drawn, then the layout's. */
export function useStageSize(): {
  size: { width: number; height: number };
  onLayout: (event: LayoutChangeEvent) => void;
} {
  const window = useWindowDimensions();
  const [measured, setMeasured] = useState<{ width: number; height: number } | null>(null);
  return {
    size: measured ?? window,
    onLayout: ({ nativeEvent }) =>
      setMeasured({ width: nativeEvent.layout.width, height: nativeEvent.layout.height }),
  };
}

export interface DeepStageProps {
  /** The bar's title: « Reconnaître un passage », « Passage reconnu ». */
  readonly title: string;
  readonly closeLabel: string;
  readonly onClose: () => void;
  /** The rosette, drawn centred on `cy` of `deepRosetteFrame` (or placed by the view itself). */
  readonly rosette?: ReactNode;
  /** The words, from the mockup's line (`.words { top: 510px }`) or from `wordsTop`. */
  readonly children: ReactNode;
  /** Where the words start, in points from the top of the screen; the mockup's line by default. */
  readonly wordsTop?: number;
  /** The buttons, at the bottom, under the thumb. */
  readonly foot: ReactNode;
  readonly size: { width: number; height: number };
  readonly onLayout: (event: LayoutChangeEvent) => void;
  readonly testID: string;
}

/**
 * The world of « Reconnaître » on the deep water (D89; award mockup `.listen`): the same water,
 * the same bar and the same places for every state (ready, listening, searching, found, nothing
 * found, microphone refused), so that the screen never turns into another one.
 *
 * - The water is always dark: everything under it takes the night values (`AppearanceScope`), the
 *   glass of the close button included (liquid-glass.md › Color on glass: lighter over dark).
 * - The bar: the round glass close button at the start, the title centred (toolbars.md ›
 *   Navigation; the mockup's `.nav`), clear of the status bar.
 * - The words scroll at the largest text sizes, under the bar and the rosette; the buttons stay
 *   in view at the bottom (layout.md › Adaptability; buttons.md: within reach of the thumb).
 */
export function DeepStage({
  title,
  closeLabel,
  onClose,
  rosette,
  children,
  wordsTop,
  foot,
  size,
  onLayout,
  testID,
}: DeepStageProps) {
  return (
    <AppearanceScope appearance="dark">
      <DeepStageInside
        title={title}
        closeLabel={closeLabel}
        onClose={onClose}
        rosette={rosette}
        wordsTop={wordsTop}
        foot={foot}
        size={size}
        onLayout={onLayout}
        testID={testID}
      >
        {children}
      </DeepStageInside>
    </AppearanceScope>
  );
}

function DeepStageInside({
  title,
  closeLabel,
  onClose,
  rosette,
  children,
  wordsTop,
  foot,
  size,
  onLayout,
  testID,
}: DeepStageProps) {
  const colors = useColors();
  const insets = useSafeInsets();
  const { cy } = deepRosetteFrame(size.width, size.height);
  const barBottom = insets.top + deepListeningShape.barHeight;
  const wordsStart = wordsTop ?? size.height * DEEP_LISTENING.wordsTop;
  return (
    <View
      style={[styles.stage, { backgroundColor: colors.deep }]}
      onLayout={onLayout}
      testID={testID}
    >
      <DeepWater width={size.width} height={size.height} />
      {rosette === undefined ? null : (
        <View pointerEvents="none" style={[styles.rosetteLine, { top: cy }]}>
          {rosette}
        </View>
      )}
      <View style={[styles.bar, { paddingTop: insets.top, height: barBottom }]}>
        <GlassCloseButton label={closeLabel} onPress={onClose} testID="listening-close" />
        <AppText
          variant="headline"
          color="onDeep"
          align="center"
          numberOfLines={2}
          style={styles.barTitle}
          testID="listening-bar-title"
        >
          {title}
        </AppText>
        <View style={styles.barBalance} />
      </View>
      <View style={{ height: Math.max(0, wordsStart - barBottom) }} />
      <ScrollView
        style={styles.words}
        contentContainerStyle={styles.wordsContent}
        alwaysBounceVertical={false}
      >
        {children}
      </ScrollView>
      <View
        style={[
          styles.foot,
          // The mockup's 46 points: the home indicator's 34, and 12 more (`.foot { bottom: 46px }`).
          { paddingBottom: insets.bottom > 0 ? insets.bottom + spacing.s3 : spacing.md },
        ]}
      >
        {foot}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The rings and the light reach past the screen's edges: they are cut there, never scrolled to.
  stage: { flex: 1, overflow: 'hidden' },
  // A line of no height at the rosette's centre: the rosette is centred on it.
  rosetteLine: {
    position: 'absolute',
    start: 0,
    end: 0,
    height: 0,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: layout.screenMargin,
    columnGap: spacing.sm,
  },
  barTitle: { flex: 1 },
  barBalance: { width: layout.touchTarget },
  words: { flex: 1 },
  // Grows to the foot, so a view can rest its last block on the buttons (« Passage reconnu »).
  wordsContent: {
    flexGrow: 1,
    paddingHorizontal: layout.screenMargin,
    paddingBottom: spacing.lg,
    rowGap: spacing.sm,
    alignItems: 'stretch',
  },
  foot: {
    paddingHorizontal: layout.screenMargin,
    paddingTop: spacing.sm,
    rowGap: spacing.xs,
  },
});
