import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { rosetteFrame } from '@/features/listening/rosette/rosette-geometry';
// The drawing alone, not the whole listening module (which reaches the reader, then this screen).
import { StillRosette } from '@/features/listening/rosette/still-rosette';
import { useBackdropGradient, useColors } from '@/ui';
import { GlassBackdrop } from '@/ui/components/glass-backdrop';

import type { Passage } from './use-home-passage';
import {
  HOME_TRANSITIONS,
  arcPoint,
  coverRadius,
  lerpRect,
  pageSolidity,
  returnSolidity,
} from './timeline';

export interface PassageOverlayProps {
  passage: Passage;
  progress: SharedValue<number>;
  appearance: 'light' | 'dark';
  /** A tap during the opening sends it back. */
  onInterrupt: () => void;
}

/** The rosette in the "Reconnaître" button, in points (`pieceSizes.markInButton` / 2 - its margin). */
const BUTTON_ROSETTE_RADIUS = 10.5;

function clamp01(value: number): number {
  'worklet';
  return Math.min(1, Math.max(0, value));
}

/**
 * What the home screen draws over itself during a passage (maquette-wow shots 10 to 13 and 30 to
 * 33): the page in frosted glass that grows out of "Lire et arroser" and turns into the paper of
 * the reader, or the listening ground that opens in a circle from "Reconnaître" while its rosette
 * grows to its place and turns one eighth. Hidden from VoiceOver: the screen that opens is
 * announced by the system (it is decoration of the change).
 */
export function PassageOverlay({
  passage,
  progress,
  appearance,
  onInterrupt,
}: PassageOverlayProps) {
  return (
    <Pressable
      style={StyleSheet.absoluteFill}
      onPress={onInterrupt}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="home-passage"
    >
      {passage.kind === 'read' ? (
        <RisingPage passage={passage} progress={progress} appearance={appearance} />
      ) : (
        <ListeningCircle passage={passage} progress={progress} />
      )}
    </Pressable>
  );
}

function RisingPage({
  passage,
  progress,
  appearance,
}: {
  passage: Passage;
  progress: SharedValue<number>;
  appearance: 'light' | 'dark';
}) {
  const window = useWindowDimensions();
  const stops = useBackdropGradient('readerPage');
  const paper = stops[stops.length - 1]?.[1];
  const { origin, direction, isCrossfade } = passage;
  const { radiusFrom, radiusTo } = HOME_TRANSITIONS.read;
  const screen = { left: 0, top: 0, width: window.width, height: window.height };

  const frameStyle = useAnimatedStyle(() => {
    const t = clamp01(progress.get());
    const rect = isCrossfade ? screen : lerpRect(origin, screen, t);
    // Insets from the four edges, in the window's own points (`measureInWindow`): the same
    // place whatever the writing direction.
    return {
      left: rect.left,
      right: screen.width - rect.left - rect.width,
      top: rect.top,
      bottom: screen.height - rect.top - rect.height,
      borderRadius: isCrossfade ? 0 : radiusFrom + (radiusTo - radiusFrom) * t,
      opacity: isCrossfade ? t : 1,
    };
  });
  const paperStyle = useAnimatedStyle(() => {
    const t = clamp01(progress.get());
    if (isCrossfade) return { opacity: 1 };
    return { opacity: direction === 'out' ? pageSolidity(t) : returnSolidity(1 - t) };
  });

  return (
    <Animated.View style={[styles.frame, frameStyle]} testID="home-passage-page">
      {isCrossfade ? null : <GlassBackdrop appearance={appearance} radius={0} veil={0} />}
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: paper }, paperStyle]} />
    </Animated.View>
  );
}

function ListeningCircle({
  passage,
  progress,
}: {
  passage: Passage;
  progress: SharedValue<number>;
}) {
  const window = useWindowDimensions();
  const colors = useColors();
  const { origin, isCrossfade } = passage;
  const from = { x: origin.left + origin.height / 2, y: origin.top + origin.height / 2 };
  const reach = coverRadius(window, from);
  const target = rosetteFrame(window.width, window.height);
  const startScale = BUTTON_ROSETTE_RADIUS / target.radius;
  const { growMs, revealMs, turnDegrees } = HOME_TRANSITIONS.recognize;
  // The circle opens faster than the rosette travels (720 against 860 in the mockup).
  const revealShare = revealMs / growMs;

  const circleStyle = useAnimatedStyle(() => {
    const k = clamp01(progress.get());
    if (isCrossfade) return { opacity: k, transform: [{ scale: 1 }] };
    const opened = clamp01(k / revealShare);
    // Never from nothing: the circle starts at the size of the button's rosette (animate skill).
    const scale = startScale + (1 - startScale) * (1 - (1 - opened) ** 3);
    return { opacity: 1, transform: [{ scale }] };
  });
  const rosetteStyle = useAnimatedStyle(() => {
    const k = clamp01(progress.get());
    if (isCrossfade) return { opacity: k, transform: [] };
    const at = arcPoint(from, { x: target.cx, y: target.cy }, k);
    const scale = startScale + (1 - startScale) * k;
    return {
      opacity: 1,
      transform: [
        { translateX: at.x - target.cx },
        { translateY: at.y - target.cy },
        { scale },
        { rotate: `${turnDegrees * k}deg` },
      ],
    };
  });

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View
        style={[
          styles.circle,
          {
            left: from.x - reach,
            right: window.width - from.x - reach,
            top: from.y - reach,
            height: reach * 2,
            borderRadius: reach,
            backgroundColor: colors.paper,
          },
          circleStyle,
        ]}
        testID="home-passage-circle"
      />
      <Animated.View
        style={[
          styles.rosette,
          {
            left: target.cx - target.radius * 2,
            right: window.width - target.cx - target.radius * 2,
            top: target.cy - target.radius * 2,
            height: target.radius * 4,
          },
          rosetteStyle,
        ]}
      >
        <StillRosette radius={target.radius} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { position: 'absolute', overflow: 'hidden' },
  circle: { position: 'absolute' },
  rosette: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});
