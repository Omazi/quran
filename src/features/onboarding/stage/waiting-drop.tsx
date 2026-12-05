import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { GARDEN_PICTURE_PIXELS } from '@/features/garden';
import { Icon, firstDropShapes as F, useColorValues, type IconSymbol } from '@/ui';

import { FOUNTAIN, STORY_MOTION, WAITING_DROP as W } from '../config';
import type { StageLayout } from '../stage-layout';
import { clamp } from '../story-math';
import { SoftLight } from './first-drop-layers';

const DROP_SYMBOL: IconSymbol = { ios: 'drop.fill', android: 'water_drop' };

/** The scene is on the dead earth: within this much of its page of the story. */
const ARRIVED = 0.02;

export interface WaitingDropProps {
  /** The scene (story-clock.ts): the drop comes once the garden has dried to the dead earth. */
  readonly position: SharedValue<number>;
  /** The pager, in its pages: the drop leaves with its page. */
  readonly pager: SharedValue<number>;
  /** The page of the flow it belongs to (page 3), and the dead earth's place in the story. */
  readonly flowPage: number;
  readonly dead: number;
  readonly layout: StageLayout;
  /** The water came back: the drop is gone. */
  readonly isRevived: boolean;
  /** The garden was touched: the drop falls (`dropFallMs`). */
  readonly isFalling: boolean;
  /** How visible the drop is, 0 to 1: the line « Touche ton jardin » of the page reads it. */
  readonly shown: SharedValue<number>;
  readonly reducedMotion: boolean;
}

/**
 * Page 3 of the short presentation (D113, mockup `apres-page3-fr.jpg`): once the garden has dried
 * to the dead earth, a drop waits above its fountain, with three rings of water on the earth under
 * it, and breathes (the one thing on the page that asks for a touch: frontend-design › use
 * non-user-triggered motion only to draw attention). At the touch it falls onto the earth with
 * the gravity of the launch's drop (launch-timeline.ts: `fall × f²`) and the water comes back
 * from the fountain (the revival's own rings). The system's water symbol, as the first drop's
 * (sf-symbols skill: one icon system). With Reduce Motion it neither breathes nor falls: it fades.
 * Decorative: the garden itself is the button, and says what a touch does.
 */
export function WaitingDrop({
  position,
  pager,
  flowPage,
  dead,
  layout,
  isRevived,
  isFalling,
  shown,
  reducedMotion,
}: WaitingDropProps) {
  const colors = useColorValues();
  const box = layout.garden;
  const kx = box.width / GARDEN_PICTURE_PIXELS.width;
  const ky = box.height / GARDEN_PICTURE_PIXELS.height;
  const cx = box.left + FOUNTAIN.cx * kx;
  const cy = box.top + FOUNTAIN.cy * ky;
  const squash = (FOUNTAIN.ry * ky) / (FOUNTAIN.rx * kx);
  const lift = box.height * W.liftShare;
  const fall = useSharedValue(0);
  const breath = useSharedValue(0);

  // The drop comes once the scene rests on the dead earth, and goes when it leaves it.
  useAnimatedReaction(
    () => !isRevived && Math.abs(position.get() - dead) < ARRIVED,
    (waits, was) => {
      if (waits === was) return;
      shown.set(withTiming(waits ? 1 : 0, { duration: STORY_MOTION.dropShowMs }));
    },
  );
  useEffect(() => {
    if (isRevived) shown.set(withTiming(0, { duration: STORY_MOTION.dropShowMs }));
  }, [isRevived, shown]);
  useEffect(() => {
    if (!isFalling) {
      fall.set(0);
      return;
    }
    // Shown at once if the person touched the garden before it had dried to the end.
    shown.set(1);
    fall.set(
      reducedMotion
        ? 0
        : withTiming(1, { duration: STORY_MOTION.dropFallMs, easing: Easing.in(Easing.quad) }),
    );
  }, [isFalling, reducedMotion, fall, shown]);
  useEffect(() => {
    if (reducedMotion) return;
    breath.set(
      withRepeat(
        withTiming(1, { duration: STORY_MOTION.dropBreathMs, easing: Easing.inOut(Easing.sin) }),
        -1,
        true,
      ),
    );
  }, [breath, reducedMotion]);

  const page = useAnimatedStyle(() => ({
    // It belongs to its page: gone half a page away, as the page's words.
    opacity: shown.get() * clamp(1 - Math.abs(pager.get() - flowPage) * 2),
  }));
  const drop = useAnimatedStyle(() => {
    const f = fall.get();
    return {
      // It lands on the earth: gone on the frame it touches it.
      opacity: f >= 1 ? 0 : 1,
      transform: [
        { translateY: f * lift },
        { scale: 1 + W.breathScale * breath.get() },
        // Stretched by its fall, as the launch's drop.
        { scaleY: 1 + W.fallStretch * f },
      ],
    };
  });
  const glow = F.dropGlow;
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, page]}
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      testID="onboarding-waiting-drop"
    >
      {W.rings.map((share, index) => {
        const rx = FOUNTAIN.rx * kx * share;
        return (
          <View
            key={share}
            style={[
              styles.ring,
              {
                left: cx - rx,
                top: cy - rx,
                width: 2 * rx,
                height: 2 * rx,
                borderRadius: rx,
                borderColor: colors.waterHighlight,
                opacity: W.ringOpacity - index * W.ringFade,
                transform: [{ scaleY: squash }],
              },
            ]}
          />
        );
      })}
      <Animated.View
        style={[styles.drop, { left: cx - glow / 2, top: cy - lift - glow / 2 }, drop]}
        testID="onboarding-waiting-drop-bead"
      >
        <View style={StyleSheet.absoluteFill}>
          <SoftLight color={colors.waterHighlight} width={glow} height={glow} />
        </View>
        <Icon symbol={DROP_SYMBOL} textStyle="title3" tint={colors.waterHighlight} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  ring: { position: 'absolute', borderWidth: StyleSheet.hairlineWidth * 3 },
  drop: {
    position: 'absolute',
    width: F.dropGlow,
    height: F.dropGlow,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
