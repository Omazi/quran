import { useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type ColorValue } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { quranStructure } from '@/data/quran';
import {
  AmiriBoldText,
  AppText,
  Icon,
  fontFamily,
  layout,
  motion,
  opticalShift,
  quranDisplayText,
  radius,
  spacing,
  stateOpacity,
  useColors,
  useColorValues,
  type IconSymbol,
  type OpticalFont,
} from '@/ui';

import { MEMORIZE_SCREEN_CONFIG } from './config';

const BACK: IconSymbol = { ios: 'chevron.backward', android: 'arrow_back' };
const CLOSE: IconSymbol = { ios: 'xmark', android: 'close' };
const CHECK: IconSymbol = { ios: 'checkmark', android: 'check' };
const LOCK: IconSymbol = { ios: 'lock', android: 'lock' };
const EASE_OUT = Easing.bezier(...motion.curves.out);

/**
 * The top of every memorization screen: a round back (or close) button, and a title pill, or no
 * title where the screen's large title says it.
 */
export function TopBar({
  title,
  subtitle,
  kind,
  label,
  onLeave,
  trailing,
}: {
  /** None where the screen's large title says it (toolbars.md › Titles: leave it empty). */
  title?: string;
  subtitle?: string | null;
  kind: 'back' | 'close';
  label: string;
  onLeave: () => void;
  trailing?: React.ReactNode;
}) {
  const colors = useColors();
  return (
    <View style={styles.top}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onLeave}
        testID="memorize-leave"
        style={({ pressed }) => [
          styles.round,
          { backgroundColor: colors.surface },
          pressed && styles.pressed,
        ]}
      >
        <Icon symbol={kind === 'back' ? BACK : CLOSE} textStyle="headline" color="ink" />
      </Pressable>
      {title === undefined ? (
        <View style={styles.noTitle} />
      ) : (
        <View
          accessible
          accessibilityRole="header"
          style={[styles.pill, { backgroundColor: colors.surface }]}
        >
          <AppText variant="headline" color="ink" numberOfLines={1}>
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="footnote" color="inkSecondary" numberOfLines={1}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
      )}
      <View style={styles.trailing}>{trailing}</View>
    </View>
  );
}

/**
 * Arabic text centred on its INK in a frame (owner, 27 November 2026): the measured offset of the
 * font (`opticalShift`, src/ui/optical.ts) moves it from the centre of its line box.
 */
export function OpticalArabic({
  text,
  font,
  size,
  color,
  testID,
}: {
  text: string;
  font: OpticalFont;
  size: number;
  color: ColorValue;
  testID?: string;
}) {
  const look = {
    color,
    textAlign: 'center',
    includeFontPadding: false,
    transform: [{ translateY: opticalShift(font, size) }],
  } as const;
  if (font === 'quranTitle') {
    // On the font's own line, with the room its deepest tails need (« القلم », D123).
    return (
      <AmiriBoldText testID={testID} numberOfLines={1} fontSize={size} style={look}>
        {text}
      </AmiriBoldText>
    );
  }
  return (
    <Text
      testID={testID}
      accessibilityLanguage="ar"
      numberOfLines={1}
      style={[{ fontFamily: fontFamily.quran, fontSize: size, writingDirection: 'rtl' }, look]}
    >
      {quranDisplayText(text)}
    </Text>
  );
}

/** The surah's cartouche: two gold capsules, "سورة <name>" centred on its ink. */
export function Cartouche({ surah }: { surah: number }) {
  const colors = useColors();
  const { cartoucheHeight, cartoucheInset, cartoucheNameSize } = MEMORIZE_SCREEN_CONFIG;
  const name = `سورة ${quranStructure.surah(surah).nameArabic}`;
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLanguage="ar"
      accessibilityLabel={name}
      testID="memorize-cartouche"
      style={[styles.cartouche, { height: cartoucheHeight, borderRadius: cartoucheHeight / 2 }]}
    >
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: cartoucheHeight / 2, borderWidth: 1, borderColor: colors.ornamentLine },
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.innerRule,
          {
            top: cartoucheInset,
            bottom: cartoucheInset,
            start: cartoucheInset,
            end: cartoucheInset,
            borderRadius: cartoucheHeight / 2 - cartoucheInset,
            borderColor: colors.ornamentLine,
          },
        ]}
      />
      <OpticalArabic
        text={name}
        font="quranTitle"
        size={cartoucheNameSize}
        color={colors.ornament}
      />
    </View>
  );
}

/** A choice in the exercises: an Arabic word or passage in a white capsule. */
export function ChoiceButton({
  text,
  state,
  onPress,
  testID,
  size,
}: {
  text: string;
  state: 'idle' | 'wrong' | 'spent' | 'right';
  onPress: () => void;
  testID: string;
  size: number;
}) {
  const colors = useColors();
  const isWrong = state === 'wrong';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLanguage="ar"
      accessibilityLabel={text}
      accessibilityState={{ disabled: state === 'spent' }}
      disabled={state === 'spent'}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.choice,
        {
          backgroundColor: isWrong ? colors.followRereadBack : colors.surface,
          borderColor: state === 'right' ? colors.ornamentLine : 'transparent',
        },
        state === 'spent' && styles.spent,
        pressed && styles.pressed,
      ]}
    >
      <OpticalArabic
        text={text}
        font="quran"
        size={size}
        color={isWrong ? colors.followRereadInk : colors.ink}
      />
    </Pressable>
  );
}

/**
 * The close of a round and of the recital (ui-award `.mround .top .round`): the symbol alone on
 * the paper, in a 44-point target (accessibility.md › Mobility), named for VoiceOver.
 */
export function CloseButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      testID="memorize-leave"
      hitSlop={spacing.xs}
      style={({ pressed }) => [styles.round, pressed && styles.pressed]}
    >
      <Icon symbol={CLOSE} textStyle="title3" color="ink" />
    </Pressable>
  );
}

export type StationState = 'done' | 'now' | 'locked';

/**
 * A station of the path on its thread of water (ui-award `.step .dot`): done, the water itself
 * with a check; the step of the day, a ring of water around its number, with a faint halo; still
 * closed, an empty ring with a lock. Never the colour alone: the symbol and the number say it too
 * (accessibility.md › Vision). Decorative for VoiceOver: the row says the step and its state.
 */
export function StationDot({ number, state }: { number: string; state: StationState }) {
  const colors = useColorValues();
  const { pathDot, pathDotRing, pathHalo } = MEMORIZE_SCREEN_CONFIG;
  const look =
    state === 'done'
      ? {
          backgroundColor: colors.waterFill,
          boxShadow: `0px 0px ${pathHalo * 2}px ${colors.waterGlow}`,
        }
      : state === 'now'
        ? {
            backgroundColor: colors.card,
            boxShadow: `inset 0px 0px 0px ${pathDotRing}px ${colors.waterFill}, 0px 0px 0px ${pathHalo}px ${colors.waterTrack}`,
          }
        : {
            backgroundColor: colors.canvas,
            boxShadow: `inset 0px 0px 0px ${pathDotRing}px ${colors.waterTrack}`,
          };
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[styles.station, { minWidth: pathDot, minHeight: pathDot }, look]}
    >
      {state === 'done' ? <Icon symbol={CHECK} textStyle="footnote" color="onAction" /> : null}
      {state === 'locked' ? <Icon symbol={LOCK} textStyle="caption" color="inkSecondary" /> : null}
      {state === 'now' ? (
        <AppText variant="footnote" emphasized color="water">
          {number}
        </AppText>
      ) : null}
    </View>
  );
}

/**
 * The listening bar of a round and of the recital (ui-award `.listenbar`, the same as the voice's,
 * D91): green from top to bottom, « J'écoute » and a calm line under it, a round stop on the
 * trailing side. Nothing to aim at while reciting but the stop (planche-06: « Aucun bouton à
 * viser pendant qu'on récite »).
 */
export function ListeningBar({
  title,
  detail,
  stopLabel,
  stopHint,
  onStop,
  stopTestID,
  testID,
}: {
  title: string;
  detail: ReactNode;
  stopLabel: string;
  stopHint?: string;
  onStop: () => void;
  stopTestID: string;
  testID: string;
}) {
  const colors = useColorValues();
  const { barStop, barStopSquare, barMinHeight } = MEMORIZE_SCREEN_CONFIG;
  return (
    <View
      testID={testID}
      style={[
        styles.bar,
        {
          minHeight: barMinHeight,
          backgroundColor: colors.followBarStart,
          backgroundImage: `linear-gradient(180deg, ${colors.followBarStart}, ${colors.followBarEnd})`,
        },
      ]}
    >
      <View style={styles.barText} accessibilityLiveRegion="polite">
        <AppText variant="headline" color="onFollowBar">
          {title}
        </AppText>
        {detail}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={stopLabel}
        accessibilityHint={stopHint}
        onPress={onStop}
        testID={stopTestID}
        style={({ pressed }) => [
          styles.stop,
          { width: barStop, height: barStop, backgroundColor: colors.followBarControl },
          pressed && styles.pressed,
        ]}
      >
        <View
          style={[
            styles.stopSquare,
            { width: barStopSquare, height: barStopSquare, backgroundColor: colors.onFollowBar },
          ]}
        />
      </Pressable>
    </View>
  );
}

/**
 * A line of the bilan that writes itself (« le bilan est une page blanche qui s'écrit », D96): it
 * comes out of the paper by its opacity and a rise of a few points, `order` lines after the first.
 * Reduce Motion: every line fades in at once, still (motion.md › Best practices: make motion
 * optional). It never holds a control: buttons are there from the first frame (direction.md ›
 * « un moment ne bloque jamais »).
 */
export function InkedLine({
  order,
  reducedMotion,
  children,
}: {
  order: number;
  reducedMotion: boolean;
  children: ReactNode;
}) {
  const shown = useSharedValue(0);
  useEffect(() => {
    const { revealMs, reducedRevealMs, endLineStaggerMs } = MEMORIZE_SCREEN_CONFIG;
    shown.set(
      withDelay(
        reducedMotion ? 0 : order * endLineStaggerMs,
        withTiming(1, { duration: reducedMotion ? reducedRevealMs : revealMs, easing: EASE_OUT }),
      ),
    );
  }, [order, reducedMotion, shown]);
  const rise = reducedMotion ? 0 : MEMORIZE_SCREEN_CONFIG.wordRise;
  const style = useAnimatedStyle(() => ({
    opacity: shown.get(),
    transform: [{ translateY: (1 - shown.get()) * rise }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: layout.screenMargin,
    paddingVertical: spacing.sm,
  },
  round: {
    width: layout.touchTarget,
    height: layout.touchTarget,
    borderRadius: layout.touchTarget / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    minHeight: layout.touchTarget,
    borderRadius: layout.touchTarget / 2,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 1,
  },
  trailing: { minWidth: layout.touchTarget, alignItems: 'flex-end' },
  // The middle of the bar, empty: the back button stays on its edge.
  noTitle: { flex: 1 },
  pressed: { opacity: stateOpacity.pressed },
  cartouche: { alignItems: 'center', justifyContent: 'center', direction: 'rtl' },
  innerRule: { position: 'absolute', borderWidth: StyleSheet.hairlineWidth, opacity: 0.7 },
  choice: {
    minHeight: 66,
    borderRadius: radius.xl,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  spent: { opacity: 0.38 },
  station: { borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  bar: {
    borderRadius: radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingStart: spacing.lg,
    paddingEnd: spacing.sm,
    paddingVertical: spacing.sm,
  },
  barText: { flex: 1, gap: 2 },
  stop: { borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  stopSquare: { borderRadius: spacing.xs },
});
