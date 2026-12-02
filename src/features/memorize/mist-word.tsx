import { useEffect, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import {
  ARABIC_INK_OFFSET_EM,
  fontFamily,
  motion,
  quranDisplayText,
  useColorValues,
  useQuranInkRoom,
} from '@/ui';

import { MEMORIZE_SCREEN_CONFIG } from './config';

const EASE_OUT = Easing.bezier(...motion.curves.out);

/**
 * A word of a verse that waits in the mist (ui-award `memorize-round`, `memorize-say`: « les mots
 * sortent de la brume », D96). It is laid out at its place from the start, its ink invisible, under
 * a soft ellipse of mist that hides it without drawing it. When it is found it comes out: the word
 * by its opacity and a rise of a few points, the mist thinning and lifting, in 0.3 s on the `out`
 * curve (direction.md › « Un moment par parcours »; animate › Easing: entering, ease-out), `delayMs`
 * after the words before it. No blur: an opacity, so no new dependency (plan.md › Étape 8).
 * Reduce Motion: a plain cross-fade, no rise, no lift, no wait (motion.md › Best practices).
 * While hidden, VoiceOver does not reach it: the word is the answer.
 */
export function MistWord({
  word,
  size,
  isRevealed,
  tone,
  delayMs,
  reducedMotion,
  testID,
}: {
  /** The word exactly as the data writes it; the font's display form is applied here. */
  word: string;
  size: number;
  isRevealed: boolean;
  /** `said`: found by the voice, it comes out green (« tes mots verdissent »); `ink` otherwise. */
  tone: 'said' | 'ink';
  delayMs: number;
  reducedMotion: boolean;
  testID: string;
}) {
  const colors = useColorValues();
  const config = MEMORIZE_SCREEN_CONFIG;
  const shown = useSharedValue(isRevealed ? 1 : 0);
  useEffect(() => {
    const duration = reducedMotion ? config.reducedRevealMs : config.revealMs;
    const target = isRevealed ? 1 : 0;
    shown.set(
      isRevealed && !reducedMotion
        ? withDelay(delayMs, withTiming(target, { duration, easing: EASE_OUT }))
        : withTiming(target, { duration, easing: EASE_OUT }),
    );
  }, [isRevealed, delayMs, reducedMotion, shown, config]);
  const rise = reducedMotion ? 0 : config.wordRise;
  const lift = reducedMotion ? 1 : config.mistLift;
  const wordStyle = useAnimatedStyle(() => ({
    opacity: shown.get(),
    transform: [{ translateY: (1 - shown.get()) * rise }],
  }));
  const mistStyle = useAnimatedStyle(() => ({
    opacity: 1 - shown.get(),
    transform: [{ scale: 1 + (lift - 1) * shown.get() }],
  }));
  const lineHeight = size * 2;
  const room = useQuranInkRoom(size, lineHeight);
  const mistHeight = size * config.mistHeightEm;
  // The mist sits on the ink, not on the line box: the measured offset of the font.
  const mistTop = (lineHeight - mistHeight) / 2 + ARABIC_INK_OFFSET_EM.quran * size;
  const gradientId = `mist${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View
      testID={testID}
      accessibilityElementsHidden={!isRevealed}
      importantForAccessibility={isRevealed ? 'auto' : 'no-hide-descendants'}
      style={styles.word}
    >
      <Animated.Text
        style={[
          {
            fontFamily: fontFamily.quran,
            fontSize: size,
            lineHeight,
            color: tone === 'said' ? colors.followSaid : colors.ink,
            ...room,
          },
          wordStyle,
        ]}
      >
        {quranDisplayText(word)}
      </Animated.Text>
      <Animated.View
        testID={`${testID}-mist`}
        pointerEvents="none"
        style={[styles.mist, { top: mistTop, height: mistHeight }, mistStyle]}
      >
        <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
          <Defs>
            <RadialGradient id={gradientId} cx="50%" cy="50%" rx="50%" ry="50%">
              <Stop offset="0" stopColor={colors.ink} stopOpacity={config.mistPeak} />
              <Stop offset="0.55" stopColor={colors.ink} stopOpacity={config.mistPeak * 0.6} />
              <Stop offset="1" stopColor={colors.ink} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill={`url(#${gradientId})`} />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  word: { direction: 'rtl' },
  mist: { position: 'absolute', start: 0, end: 0 },
});
