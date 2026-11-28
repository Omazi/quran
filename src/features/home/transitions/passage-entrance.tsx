import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { useReducedMotion } from '@/ui';

import { CURVES, HOME_TRANSITIONS } from './timeline';

/** The value of `via` in the address of a screen opened after a passage drawn by the home. */
export const PASSAGE_VIA = 'home';

/**
 * The options of a screen the home screen opens after drawing the passage itself: no animation of
 * the system's (the passage already covered the screen), in and out.
 */
export function passageScreenOptions(params: unknown): { animation?: 'none' } {
  const via = (params as { via?: unknown } | undefined)?.via;
  return via === PASSAGE_VIA ? { animation: 'none' } : {};
}

export interface PassageEntranceProps {
  /** Opened after the home's passage: the content rises. Otherwise it is shown as it is. */
  isActive: boolean;
  /**
   * The colour the passage ended on (the reader's paper): it stays under the content while the
   * content comes in, so that nothing behind the screen ever shows through.
   */
  background: string;
  children: ReactNode;
}

/**
 * The end of the reading passage on the reader (maquette-wow toReader): the page drawn by the
 * home screen is in place; the text rises onto it. The whole reader rises as one block (the
 * mockup staggers its first lines by 50 ms, which the reader's list does not expose). With Reduce
 * Motion, a crossfade.
 */
export function PassageEntrance({ isActive, background, children }: PassageEntranceProps) {
  const isMotionReduced = useReducedMotion();
  const shown = useSharedValue(isActive ? 0 : 1);
  useEffect(() => {
    if (!isActive) return;
    const { textRise } = HOME_TRANSITIONS.read;
    const duration = isMotionReduced ? HOME_TRANSITIONS.crossfadeMs : textRise.ms;
    const delay = isMotionReduced ? 0 : textRise.delayMs;
    const { x1, y1, x2, y2 } = CURVES.easeOut;
    shown.set(withDelay(delay, withTiming(1, { duration, easing: Easing.bezier(x1, y1, x2, y2) })));
  }, [isActive, isMotionReduced, shown]);
  const rises = !isMotionReduced;
  const style = useAnimatedStyle(() => ({
    opacity: shown.get(),
    transform: [
      { translateY: rises ? (1 - shown.get()) * HOME_TRANSITIONS.read.textRise.distance : 0 },
    ],
  }));
  return (
    <View style={[styles.fill, { backgroundColor: background }]}>
      <Animated.View style={[styles.fill, style]}>{children}</Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
