import { useCallback, useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import {
  friendShapes,
  getWritingDirection,
  Icon,
  layout,
  motion,
  radius,
  useColorValues,
  useReducedMotion,
  type IconSymbol,
} from '@/ui';

const HEART_FILLED: IconSymbol = { ios: 'heart.fill', android: 'favorite' };

/** A point in the first screen of the friend's page. */
interface Point {
  readonly x: number;
  readonly y: number;
}

export interface RisingHeartState {
  /** On the first screen: the heart flies in its coordinates. */
  readonly containerRef: RefObject<ComponentRef<typeof View> | null>;
  /** On the « Encourager » button: the heart leaves from it. */
  readonly sourceRef: RefObject<ComponentRef<typeof View> | null>;
  /** Where the fountain stands (the garden tells it), null when not known. */
  readonly setTarget: (point: Point | null) => void;
  /** A touch anywhere skips the moment: everything takes its final value (direction.md, § 4). */
  readonly skip: () => void;
  readonly progress: SharedValue<number>;
  readonly path: { readonly from: Point; readonly to: Point } | null;
  readonly isMotionReduced: boolean;
}

/** The share of `value` between `from` and `to`, 0 to 1 (the mockup's `M.seg`). */
function segment(value: number, from: number, to: number): number {
  'worklet';
  return Math.min(1, Math.max(0, (value - from) / (to - from)));
}

function easeOut(value: number): number {
  'worklet';
  return 1 - (1 - value) * (1 - value) * (1 - value);
}

/**
 * « Le cœur monte jusqu’à sa fontaine » (ui-award `friend-encourage`, 2.2 s; direction.md, § 4):
 * once today's encouragement is sent, the heart leaves the button, rises to the fountain while it
 * grows by half, and two rings of light open there. It plays when the encouragement is answered,
 * never before (what is drawn is what happened). Rare, a reward: the case `animate` allows over
 * 0.3 s (SKILLS.md, deviation of D94). With Reduce Motion, the heart appears at the fountain and
 * fades, without flying (motion.md › Best practices: make motion optional).
 */
export function useRisingHeart(encouragedToday: boolean, fallback: Point | null): RisingHeartState {
  const containerRef = useRef<ComponentRef<typeof View>>(null);
  const sourceRef = useRef<ComponentRef<typeof View>>(null);
  const target = useRef<Point | null>(null);
  const was = useRef(encouragedToday);
  const fallbackRef = useRef(fallback);
  useEffect(() => {
    fallbackRef.current = fallback;
  });
  const progress = useSharedValue(1);
  const isMotionReduced = useReducedMotion();
  const [path, setPath] = useState<{ from: Point; to: Point } | null>(null);

  const setTarget = useCallback((point: Point | null) => {
    target.current = point;
  }, []);
  const skip = useCallback(() => {
    cancelAnimation(progress);
    progress.set(1);
  }, [progress]);

  useEffect(() => {
    const before = was.current;
    was.current = encouragedToday;
    if (before || !encouragedToday) return;
    const container = containerRef.current;
    const source = sourceRef.current;
    const to = target.current ?? fallbackRef.current;
    // Drawn at once from the fountain itself, then from the button as soon as it is measured.
    setPath({ from: to ?? { x: 0, y: 0 }, to: to ?? { x: 0, y: 0 } });
    progress.set(0);
    progress.set(
      withTiming(1, {
        duration: isMotionReduced ? motion.durationsMs.sheet : friendShapes.heart.duration,
        easing: Easing.linear,
      }),
    );
    if (container === null || source === null || typeof source.measureLayout !== 'function') return;
    const isRtl = getWritingDirection() === 'rtl';
    source.measureLayout(
      container,
      (x: number, y: number, width: number, height: number) =>
        // From the heart of the button, at its leading side.
        setPath({
          from: { x: isRtl ? x + width - height * 0.7 : x + height * 0.7, y: y + height / 2 },
          to: to ?? { x: x + width / 2, y: y - height * 4 },
        }),
      () => undefined,
    );
  }, [encouragedToday, isMotionReduced, progress]);

  return { containerRef, sourceRef, setTarget, skip, progress, path, isMotionReduced };
}

/** What the moment draws: its time, its path, and whether motion is reduced. */
export type RisingHeartDrawing = Pick<RisingHeartState, 'progress' | 'path' | 'isMotionReduced'>;

/** What the moment draws, over the first screen, never in the way of a touch. */
export function RisingHeart({ heart }: { heart: RisingHeartDrawing }) {
  if (heart.path === null) return null;
  return (
    <View
      pointerEvents="none"
      // Measured points are counted from the left in both directions: the layer keeps them so.
      style={[StyleSheet.absoluteFill, styles.points]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="friend-heart"
    >
      {heart.isMotionReduced ? null : (
        <>
          <Ring heart={heart} delay={0} />
          <Ring heart={heart} delay={friendShapes.heart.ringDelay} />
        </>
      )}
      <Heart heart={heart} />
    </View>
  );
}

const HALF = 0.5;
/** A ring opens over 80 % of the time after the heart has landed (`(hit - d) / 0.8`). */
const RING_SPAN = 0.8;
const HEART_SIZE = 30;

function Heart({ heart }: { heart: RisingHeartDrawing }) {
  const colors = useColorValues();
  const { from, to } = heart.path ?? { from: { x: 0, y: 0 }, to: { x: 0, y: 0 } };
  const { rise, growth } = friendShapes.heart;
  const isStill = heart.isMotionReduced;
  const style = useAnimatedStyle(() => {
    const p = heart.progress.value;
    if (isStill) {
      // A fade at the fountain: in, then out.
      return {
        opacity: Math.sin(Math.PI * p),
        transform: [{ translateX: to.x - HEART_SIZE / 2 }, { translateY: to.y - HEART_SIZE / 2 }],
      };
    }
    const fly = easeOut(segment(p, 0.05, rise));
    const x = from.x + (to.x - from.x) * fly;
    const y = from.y + (to.y - from.y) * fly;
    const scale = 1 + growth * Math.sin(fly * Math.PI);
    return {
      opacity: p < rise + 0.03 ? 1 : 0,
      transform: [
        { translateX: x - HEART_SIZE / 2 },
        { translateY: y - HEART_SIZE / 2 },
        { scale },
      ],
    };
  });
  return (
    <Animated.View style={[styles.heart, style]}>
      <Icon symbol={HEART_FILLED} textStyle="title1" tint={colors.heart} />
    </Animated.View>
  );
}

function Ring({ heart, delay }: { heart: RisingHeartDrawing; delay: number }) {
  const colors = useColorValues();
  const to = heart.path?.to ?? { x: 0, y: 0 };
  const { rise, ringWidth, ringHeight } = friendShapes.heart;
  const style = useAnimatedStyle(() => {
    const hit = segment(heart.progress.value, rise, 1);
    const r = easeOut(Math.min(1, Math.max(0, (hit - delay) / RING_SPAN)));
    const shown = hit > delay && r < 1;
    const width = HEART_SIZE + r * ringWidth;
    const height = HEART_SIZE * HALF + r * ringHeight;
    return {
      opacity: shown ? 0.9 * (1 - r) : 0,
      width,
      height,
      transform: [{ translateX: to.x - width / 2 }, { translateY: to.y - height / 2 }],
    };
  });
  return <Animated.View style={[styles.ring, { borderColor: colors.heart }, style]} />;
}

const styles = StyleSheet.create({
  points: { direction: 'ltr' },
  heart: { position: 'absolute', top: 0, start: 0 },
  ring: {
    position: 'absolute',
    top: 0,
    start: 0,
    borderRadius: radius.full,
    borderWidth: layout.outlineWidth * 1.5,
  },
});
