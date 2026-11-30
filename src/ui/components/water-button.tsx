import { useEffect, useState, type RefObject } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { useReducedMotion } from '../device-settings';
import { getWritingDirection, ltrFigure, ltrFiguresRow } from '../direction';
import { Icon } from '../native';
import type { IconSymbol } from '../native/types';
import { layout, motion, pieceSizes, radius, spacing, stateOpacity } from '../tokens';
import { useColors, useColorValues } from '../use-colors';
import { AppText } from './app-text';
import type { ActionButtonView } from './action-button';

/** The level and the wave move like the mockup's `transition: transform .9s var(--ease-out)`. */
const FILL_MS = 900;
const EASE_OUT = Easing.bezier(...motion.curves.out);
/** The wave answers a page that counted: wider, narrower, back (`@keyframes v3slosh`, 0.7 s). */
const SLOSH = { wide: 2.2, narrow: 0.6, ms: 700 } as const;

export interface WaterButtonProps {
  /** What the button does, starting with a verb ("Lire et arroser"). */
  label: string;
  symbol: IconSymbol;
  /** Pages read today and the day's goal: the water fills `read / goal` of the button. */
  read: number;
  goal: number;
  /** What VoiceOver reads as the button's value ("Aujourd'hui : 5 pages sur 8"). */
  accessibilityValue: string;
  accessibilityHint?: string;
  onPress: () => void;
  /** A new number each time a page has just counted: the wave on the water's edge moves. */
  sloshKey?: number;
  /** The button's own view, for a transition that starts from where it is. */
  measureRef?: RefObject<ActionButtonView | null>;
  /** Shares a row and takes the room left (default), or spans the width of a column. */
  grows?: boolean;
  testID?: string;
}

/** The share of the button the water covers, from 0 to 1. A goal of 0 is a full day. */
export function waterLevel(read: number, goal: number): number {
  if (!Number.isFinite(read) || !Number.isFinite(goal) || read < 0 || goal < 0) {
    throw new RangeError(`A day's water needs pages read and a goal, not ${read} of ${goal}.`);
  }
  if (goal === 0) return 1;
  return Math.min(1, read / goal);
}

/**
 * The main button of the home garden, which is also the day's gauge (award review v3, approved by
 * the owner on 28 November 2026): it fills with water as the day's pages are read, the count
 * written at its end. One control, one colour of action on the screen (liquid-glass.md › Color on
 * glass: color the background of the primary action; buttons.md › Style: one prominent button).
 * The water moves by a transform only, never by its width (animate skill › step 4), on the UI
 * thread; with Reduce Motion it takes its level at once and the wave stays still
 * (motion.md › Make motion optional). The level is never the only carrier: the count says it in
 * text, and VoiceOver hears it as the button's value (accessibility.md › Vision). In Arabic the
 * water fills from the right, the side reading starts (right-to-left.md › Controls).
 */
export function WaterButton({
  label,
  symbol,
  read,
  goal,
  accessibilityValue,
  accessibilityHint,
  onPress,
  sloshKey,
  measureRef,
  grows = true,
  testID,
}: WaterButtonProps) {
  const colors = useColors();
  const values = useColorValues();
  const isMotionReduced = useReducedMotion();
  const isRightToLeft = getWritingDirection() === 'rtl';
  const [width, setWidth] = useState(0);
  const level = waterLevel(read, goal);
  const isFull = level >= 1;
  const shown = useSharedValue(level);
  const lip = useSharedValue(1);

  useEffect(() => {
    shown.set(isMotionReduced ? level : withTiming(level, { duration: FILL_MS, easing: EASE_OUT }));
  }, [level, isMotionReduced, shown]);

  useEffect(() => {
    if (sloshKey === undefined || sloshKey === 0 || isMotionReduced) return;
    const third = SLOSH.ms / 3;
    lip.set(
      withSequence(
        withTiming(SLOSH.wide, { duration: third, easing: EASE_OUT }),
        withTiming(SLOSH.narrow, { duration: third, easing: EASE_OUT }),
        withTiming(1, { duration: third, easing: EASE_OUT }),
      ),
    );
  }, [sloshKey, isMotionReduced, lip]);

  const waterStyle = useAnimatedStyle(() => {
    const k = shown.get();
    // The edge stands back from the level by the inset, so the wave sits on it; full, no edge.
    const back = k >= 1 ? 0 : (1 - k) * width + pieceSizes.waterLipInset;
    return { transform: [{ translateX: isRightToLeft ? back : -back }] };
  });
  const lipStyle = useAnimatedStyle(() => ({
    opacity: shown.get() >= 1 ? 0 : 1,
    transform: [{ scaleX: lip.get() }],
  }));

  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  const gradientId = `water-${testID ?? 'button'}`;
  return (
    <View ref={measureRef} collapsable={false} style={grows ? styles.grows : styles.spans}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: accessibilityValue }}
        accessibilityHint={accessibilityHint}
        onPress={onPress}
        onLayout={onLayout}
        testID={testID}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: colors.actionDry },
          pressed ? styles.pressed : null,
        ]}
      >
        {width === 0 ? null : (
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, waterStyle]}
            testID={testID === undefined ? undefined : `${testID}-water`}
          >
            <Svg width={width} height="100%" style={StyleSheet.absoluteFill}>
              <Defs>
                <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={values.actionWaterTop} />
                  <Stop offset="0.3" stopColor={values.actionWater} />
                  <Stop offset="1" stopColor={values.actionWaterDeep} />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width={width} height="100%" fill={`url(#${gradientId})`} />
            </Svg>
            {isFull ? null : (
              <Animated.View
                style={[styles.lip, isRightToLeft ? styles.lipStart : styles.lipEnd, lipStyle]}
              >
                <Svg
                  width={pieceSizes.waterLipWidth}
                  height="100%"
                  viewBox="0 0 9 52"
                  preserveAspectRatio="none"
                >
                  <Path d={isRightToLeft ? MIRRORED_WAVE : WAVE} fill={values.actionWater} />
                </Svg>
                <View
                  style={[
                    styles.shine,
                    isRightToLeft ? styles.shineStart : styles.shineEnd,
                    { backgroundColor: colors.actionWaterLip },
                  ]}
                />
              </Animated.View>
            )}
          </Animated.View>
        )}
        <View style={styles.content} pointerEvents="none">
          <Icon symbol={symbol} textStyle="headline" color="onAction" />
          <AppText variant="headline" color="onAction" style={styles.label}>
            {label}
          </AppText>
          <View
            style={[styles.count, ltrFiguresRow]}
            accessibilityElementsHidden
            importantForAccessibility="no"
            testID={testID === undefined ? undefined : `${testID}-count`}
          >
            <AppText
              variant="calloutEmphasized"
              color="onAction"
              style={[styles.figures, ltrFigure]}
            >
              {String(read)}
            </AppText>
            <AppText variant="footnote" color="onAction" style={[styles.figures, ltrFigure]}>
              {`/${goal}`}
            </AppText>
          </View>
        </View>
      </Pressable>
    </View>
  );
}

/** The water's edge, a soft wave 9 points wide, drawn on the dry side of the level. */
const WAVE = 'M0 0 C6 8 9 14 6 22 C3 30 9 38 5 46 L3 52 L0 52 Z';
const MIRRORED_WAVE = 'M9 0 C3 8 0 14 3 22 C6 30 0 38 4 46 L6 52 L9 52 Z';

const styles = StyleSheet.create({
  grows: { flexGrow: 1, flexBasis: 0 },
  spans: { alignSelf: 'stretch' },
  button: {
    minHeight: pieceSizes.actionHeight,
    borderRadius: radius.full,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  pressed: { opacity: stateOpacity.pressed },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: pieceSizes.waterLabelGap,
    paddingStart: pieceSizes.waterPadStart,
    paddingEnd: pieceSizes.waterPadEnd,
    paddingVertical: spacing.sm,
    minHeight: pieceSizes.actionHeight,
  },
  label: { flex: 1 },
  count: { flexDirection: 'row', alignItems: 'baseline' },
  // Figures of one width: the count does not shift as it grows (typography skill, tabular figures).
  figures: { fontVariant: ['tabular-nums'] },
  lip: { position: 'absolute', top: 0, bottom: 0, width: pieceSizes.waterLipWidth },
  lipEnd: { left: '100%', marginLeft: -layout.outlineWidth, transformOrigin: 'left' },
  lipStart: { right: '100%', marginRight: -layout.outlineWidth, transformOrigin: 'right' },
  shine: {
    position: 'absolute',
    top: pieceSizes.waterShineInset,
    bottom: pieceSizes.waterShineInset,
    width: pieceSizes.waterShineWidth,
    borderRadius: radius.full,
  },
  shineEnd: { right: pieceSizes.waterShineEdge },
  shineStart: { left: pieceSizes.waterShineEdge },
});
