import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { DropPicture, SplashRings, TrailPicture } from '@/features/launch';
// Deep import: the sizes and times of the entrance's drop, which this one is (D149).
import { ENTRANCE } from '@/features/launch/config';
import { entranceLook } from '@/ui';

export interface LightDropProps {
  /** Where it appears, high in the sky, and the basin it falls into, in points of the screen. */
  from: { readonly x: number; readonly y: number };
  to: { readonly x: number; readonly y: number };
  /** How long it falls. */
  fallMs: number;
  /** The screen's size: the drop and its rings are sized on its width, as the entrance's. */
  width: number;
  height: number;
}

/**
 * The first drop of the first day (D150, the mockup's 2nd and 3rd screens): the same drop of light
 * as the entrance's (D149) — the lit tear in its glow, its streak above it — falls from the sky into
 * the basin, accelerating as a falling thing does (the entrance's own deviation 551: gravity, not an
 * element of the interface coming in), then the same flash and two rings where it touches. Moved
 * by transforms on the UI thread only. Never drawn with Reduce Motion: the story does not ask for it.
 */
export function LightDrop({ from, to, fallMs, width, height }: LightDropProps) {
  const { radius, trail, trailIn, trailOut } = ENTRANCE.drop;
  const { from: splashFrom, to: splashTo } = ENTRANCE.splash;
  const big = radius[0] * width;
  const small = radius[1] * width;
  const box = big * entranceLook.drop.glowRadii * 2;
  const trailLength = trail * width;
  const trailWidth = big * 0.7;
  const fall = useSharedValue(0);
  const splash = useSharedValue(-1);

  useEffect(() => {
    fall.set(0);
    fall.set(withTiming(1, { duration: fallMs, easing: Easing.in(Easing.quad) }));
    splash.set(-1);
    splash.set(
      withDelay(
        fallMs,
        withSequence(
          withTiming(0, { duration: 0 }),
          withTiming(1, { duration: splashTo - splashFrom, easing: Easing.linear }),
        ),
      ),
    );
  }, [fall, splash, fallMs, splashFrom, splashTo]);

  const dropStyle = useAnimatedStyle(() => {
    const k = fall.get();
    const x = from.x + (to.x - from.x) * k;
    const y = from.y + (to.y - from.y) * k;
    const scale = (big + (small - big) * k) / big;
    return {
      opacity: k >= 1 ? 0 : 1,
      transform: [{ translateX: x - box / 2 }, { translateY: y - box / 2 }, { scale }],
    };
  });
  const trailStyle = useAnimatedStyle(() => {
    const k = fall.get();
    const y = from.y + (to.y - from.y) * k;
    const shown =
      Math.min(1, k / trailIn) * (1 - Math.max(0, Math.min(1, (k - trailOut) / (1 - trailOut))));
    const share = Math.max(0.001, shown);
    return {
      opacity: shown > 0 && k < 1 ? 1 : 0,
      transform: [
        { translateX: from.x + (to.x - from.x) * k - trailWidth / 2 },
        { translateY: y - trailLength * share },
        { scaleY: share },
      ],
    };
  });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="first-day-drop">
      <SplashRings splash={splash} basin={to} width={width} height={height} />
      <Animated.View style={[styles.corner, { transformOrigin: 'top' }, trailStyle]}>
        <TrailPicture width={trailWidth} length={trailLength} />
      </Animated.View>
      <Animated.View style={[styles.corner, dropStyle]}>
        <DropPicture radius={big} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  corner: { position: 'absolute', left: 0, top: 0 },
});
