import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { pieceSizes, useColors } from '@/ui';

import type { HoldRingValues } from './contemplate-layer';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const SIZE = pieceSizes.holdRing;
const STROKE = pieceSizes.holdRingStroke;
const RADIUS = (SIZE - STROKE) / 2;
const LENGTH = 2 * Math.PI * RADIUS;

/**
 * The ring that closes under the finger holding the home garden (rendu 4.13): from the top, all the
 * way round in the time of the hold, so one sees that holding does something and how long it takes
 * (feedback.md › Best practices; gestures skill: a hold shows its progress). In the glass's ink,
 * on the garden, untouchable and hidden from VoiceOver, which has the action « Contempler ».
 * Placed in points from the screen's top left, as the touch reports it: it does not mirror.
 */
export function HoldRing({ ring }: { ring: HoldRingValues }) {
  const colors = useColors();
  const place = useAnimatedStyle(() => ({
    opacity: ring.opacity.get(),
    transform: [{ translateX: ring.x.get() - SIZE / 2 }, { translateY: ring.y.get() - SIZE / 2 }],
  }));
  const traced = useAnimatedProps(() => ({
    strokeDashoffset: LENGTH * (1 - ring.progress.get()),
  }));
  return (
    <View
      style={styles.layer}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View style={[styles.ring, place]} testID="home-hold-ring">
        <Svg width={SIZE} height={SIZE}>
          <AnimatedCircle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke={colors.calloutLeader}
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={[LENGTH, LENGTH]}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
            animatedProps={traced}
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, direction: 'ltr' },
  // `start` in a layer that is always left to right: the screen's left edge, in Arabic too.
  ring: { position: 'absolute', top: 0, start: 0, width: SIZE, height: SIZE },
});
