import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { GARDEN_HOLD, type GardenControls, type GardenHold } from '@/features/garden';
import { playHaptic } from '@/features/feedback';
import { useGenderedTranslation } from '@/features/gender';
import { BrandMark } from '@/features/launch';
import { AppearanceScope, AppText, motion, spacing, useSafeInsets } from '@/ui';

import { CONTEMPLATE_MOTION } from './config';
import { setContemplating, signatureKey } from './contemplation';

const DRAWER = Easing.bezier(...CONTEMPLATE_MOTION.drawer);
const EASE_OUT = Easing.bezier(...motion.curves.out);

export interface Contemplation {
  /** 1: the interface is there; 0: it has left (`chromeStyle` reads it). */
  readonly chrome: SharedValue<number>;
  /** 0 at rest, 1 when the interface has stepped aside (the top rises, the dock sinks). */
  readonly aside: SharedValue<number>;
  readonly isOn: boolean;
  /** The hold on the garden (`useGardenGestures`). */
  readonly hold: GardenHold;
  readonly enter: () => void;
  readonly leave: () => void;
}

/**
 * « Contempler » (award review v3, approved by the owner on 28 November 2026): hold the garden and
 * the interface leaves; there is nothing but the garden, the sky and a small signature, the picture
 * one takes. A tap anywhere brings everything back, and so does letting go before the hold is
 * complete. While the finger holds, the interface fades linearly (one sees that holding does
 * something); let go early, it comes back four times faster (gestures skill, "Hold gestures are
 * asymmetric"). With Reduce Motion, no fading during the hold, and the interface leaves and comes
 * back by its opacity alone (motion.md › Make motion optional). A soft haptic when the garden is
 * reached (playing-haptics.md › complement a discrete event).
 */
export function useContemplation(
  controls: RefObject<GardenControls | null>,
  isMotionReduced: boolean,
  isFocused: boolean,
): Contemplation {
  const { t } = useGenderedTranslation('home');
  const chrome = useSharedValue(1);
  const aside = useSharedValue(0);
  const [isOn, setOn] = useState(false);
  const isHeld = useRef(false);
  const isOnRef = useRef(false);

  const enter = useCallback(() => {
    if (isOnRef.current) return;
    isOnRef.current = true;
    setOn(true);
    setContemplating(true);
    controls.current?.contemplate(true);
    playHaptic('soft');
    const { outMs, outReducedMs } = CONTEMPLATE_MOTION;
    chrome.set(
      withTiming(0, { duration: isMotionReduced ? outReducedMs : outMs, easing: EASE_OUT }),
    );
    aside.set(isMotionReduced ? 0 : withTiming(1, { duration: outMs, easing: EASE_OUT }));
    AccessibilityInfo.announceForAccessibility(t('contemplate.entered'));
  }, [aside, chrome, controls, isMotionReduced, t]);

  const leave = useCallback(() => {
    if (!isOnRef.current) return;
    isOnRef.current = false;
    setOn(false);
    setContemplating(false);
    controls.current?.contemplate(false);
    const { backMs, backDelayMs } = CONTEMPLATE_MOTION;
    chrome.set(withDelay(backDelayMs, withTiming(1, { duration: backMs, easing: DRAWER })));
    aside.set(
      isMotionReduced
        ? 0
        : withDelay(backDelayMs, withTiming(0, { duration: backMs, easing: DRAWER })),
    );
  }, [aside, chrome, controls, isMotionReduced]);

  // The home is left (another tab, the reader): it comes back as it was.
  useEffect(() => {
    if (!isFocused) leave();
  }, [isFocused, leave]);
  useEffect(() => () => setContemplating(false), []);

  const hold = useMemo<GardenHold>(
    () => ({
      onPressIn: () => {
        isHeld.current = false;
        if (isOnRef.current || isMotionReduced) return;
        chrome.set(
          withTiming(CONTEMPLATE_MOTION.holdFadeTo, {
            duration: GARDEN_HOLD.minDurationMs,
            easing: Easing.linear,
          }),
        );
      },
      onHold: () => {
        isHeld.current = true;
        enter();
      },
      onRelease: () => {
        if (isHeld.current || isOnRef.current) return;
        chrome.set(
          withTiming(1, {
            duration: GARDEN_HOLD.minDurationMs / CONTEMPLATE_MOTION.earlyReleaseRate,
            easing: EASE_OUT,
          }),
        );
      },
    }),
    [chrome, enter, isMotionReduced],
  );

  return { chrome, aside, isOn, hold, enter, leave };
}

export interface ContemplateLayerProps {
  readonly isOn: boolean;
  /** The person's name in the app, or null: « Mon jardin ». */
  readonly name: string | null;
  /** « Hizb 25, le jeudi 26 novembre à 18:24 ». */
  readonly when: string;
  /** The ink of the signature, read on the foot of the sky (`signatureInkOf`). */
  readonly ink: string;
  /** The appearance whose heading is that ink: its words take it through their colour role. */
  readonly inkAppearance: 'light' | 'dark';
  readonly isMotionReduced: boolean;
  readonly onLeave: () => void;
  /** Told where the signature's top is, in points from the top of the screen, once laid out. */
  readonly onSignatureTop?: (top: number) => void;
}

/**
 * What is left on the screen while the garden is contemplated: a signature at the foot of the sky
 * (the icon's calligraphy, whose garden, which hizb and when), and the whole screen as one control
 * that brings the interface back. For VoiceOver it is one modal element, « Revenir au jardin »,
 * which the escape gesture also leaves (voiceover.md › Navigation).
 */
export function ContemplateLayer({
  isOn,
  name,
  when,
  ink,
  inkAppearance,
  isMotionReduced,
  onLeave,
  onSignatureTop,
}: ContemplateLayerProps) {
  const { t } = useGenderedTranslation('home');
  const insets = useSafeInsets();
  const shown = useSharedValue(0);
  // The signature exists only while it is seen, and while it fades out after a tap.
  const [isFading, setFading] = useState(false);
  const [wasOn, setWasOn] = useState(isOn);
  if (wasOn !== isOn) {
    // Adjusting state while rendering, as React advises for a prop change: off starts the fade.
    setWasOn(isOn);
    setFading(!isOn);
  }
  useEffect(() => {
    if (!isFading) return undefined;
    const timer = setTimeout(() => setFading(false), CONTEMPLATE_MOTION.signReducedMs);
    return () => clearTimeout(timer);
  }, [isFading]);
  const isDrawn = isOn || isFading;
  useEffect(() => {
    const { signDelayMs, signMs, signReducedMs } = CONTEMPLATE_MOTION;
    shown.set(
      isOn
        ? withDelay(
            signDelayMs,
            withTiming(1, { duration: isMotionReduced ? signReducedMs : signMs, easing: EASE_OUT }),
          )
        : withTiming(0, { duration: signReducedMs }),
    );
  }, [isOn, isMotionReduced, shown]);
  const signStyle = useAnimatedStyle(() => ({
    opacity: shown.get(),
    transform: [
      { translateY: isMotionReduced ? 0 : (1 - shown.get()) * CONTEMPLATE_MOTION.signRise },
    ],
  }));
  const signature = signatureKey(name);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={isOn ? 'auto' : 'none'}>
      {isOn ? (
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onLeave}
          accessibilityRole="button"
          accessibilityLabel={t('contemplate.leave')}
          accessibilityHint={t('contemplate.hint')}
          accessibilityViewIsModal
          onAccessibilityEscape={onLeave}
          testID="home-contemplate-leave"
        />
      ) : null}
      {!isDrawn ? null : (
        <Animated.View
          pointerEvents="none"
          style={[styles.signature, { bottom: insets.bottom + spacing.lg }, signStyle]}
          onLayout={(event) => onSignatureTop?.(event.nativeEvent.layout.y)}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          testID="home-contemplate-signature"
        >
          <BrandMark size={CONTEMPLATE_MOTION.markSize} ink={ink} />
          <AppearanceScope appearance={inkAppearance}>
            <AppText variant="title2" color="heading" align="center">
              {t(signature.key, { name: signature.name })}
            </AppText>
            <AppText variant="footnote" color="heading" align="center" style={styles.when}>
              {when}
            </AppText>
          </AppearanceScope>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  signature: {
    position: 'absolute',
    start: spacing.lg,
    end: spacing.lg,
    alignItems: 'center',
    rowGap: spacing.xs,
  },
  when: { opacity: CONTEMPLATE_MOTION.whenOpacity },
});
