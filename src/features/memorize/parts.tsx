import { Pressable, StyleSheet, Text, View, type ColorValue } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { quranStructure } from '@/data/quran';
import {
  AppText,
  Icon,
  fontFamily,
  layout,
  opticalShift,
  quranDisplayText,
  radius,
  spacing,
  stateOpacity,
  useColors,
  type IconSymbol,
  type OpticalFont,
} from '@/ui';

import { MEMORIZE_SCREEN_CONFIG } from './config';

const BACK: IconSymbol = { ios: 'chevron.backward', android: 'arrow_back' };
const CLOSE: IconSymbol = { ios: 'xmark', android: 'close' };

/** The top of every memorization screen: a round back (or close) button, and a title pill. */
export function TopBar({
  title,
  subtitle,
  kind,
  label,
  onLeave,
  trailing,
}: {
  title: string;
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
      <View style={styles.trailing}>{trailing}</View>
    </View>
  );
}

/** Progress dots of a round: done in gold, the current one longer, in green. */
export function RoundDots({ done, total }: { done: number; total: number }) {
  const colors = useColors();
  return (
    <View style={styles.dots} importantForAccessibility="no-hide-descendants">
      {Array.from({ length: total }, (_, index) => (
        <View
          key={index}
          style={[
            styles.dot,
            {
              backgroundColor:
                index < done
                  ? colors.ornamentLine
                  : index === done
                    ? colors.actionTint
                    : colors.track,
            },
            index === done && styles.dotNow,
          ]}
        />
      ))}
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
  return (
    <Text
      testID={testID}
      accessibilityLanguage="ar"
      numberOfLines={1}
      style={{
        fontFamily: font === 'quran' ? fontFamily.quran : fontFamily.quranTitle,
        fontSize: size,
        color,
        writingDirection: 'rtl',
        textAlign: 'center',
        includeFontPadding: false,
        transform: [{ translateY: opticalShift(font, size) }],
      }}
    >
      {font === 'quran' ? quranDisplayText(text) : text}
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

// The validated eight-pointed star of the hizb quarters (rosette-geometry.ts): 16 points.
const HOLLOW = Math.SQRT1_2 / Math.cos(Math.PI / 8);
function starPath(radiusOut: number): string {
  let path = '';
  for (let index = 0; index < 16; index += 1) {
    const length = index % 2 === 0 ? radiusOut : radiusOut * HOLLOW;
    const angle = (index * Math.PI) / 8 - Math.PI / 2;
    path += `${index === 0 ? 'M' : 'L'}${(Math.cos(angle) * length).toFixed(2)} ${(Math.sin(angle) * length).toFixed(2)}`;
  }
  return `${path}Z`;
}
const STAR = starPath(21);

/** A station of the path: the star, filled gold when done, green when it is the current one. */
export function StepStar({ number, state }: { number: string; state: 'done' | 'now' | 'locked' }) {
  const colors = useColors();
  const stroke =
    state === 'now' ? colors.actionTint : state === 'locked' ? colors.track : colors.ornamentLine;
  const fill = state === 'done' ? colors.ornamentLine : colors.paper;
  return (
    <View style={styles.star} importantForAccessibility="no-hide-descendants">
      <Svg width={46} height={46} viewBox="-23 -23 46 46">
        <Path d={STAR} fill={fill} stroke={stroke} strokeWidth={1.4} strokeLinejoin="round" />
      </Svg>
      <View style={StyleSheet.absoluteFill}>
        <View style={styles.starNumber}>
          <AppText
            variant="headline"
            color={state === 'done' ? 'onAction' : state === 'now' ? 'actionTint' : 'inkSecondary'}
          >
            {number}
          </AppText>
        </View>
      </View>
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
  pressed: { opacity: stateOpacity.pressed },
  dots: { flexDirection: 'row', gap: spacing.xs, marginTop: 2 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  dotNow: { width: 14 },
  cartouche: { alignItems: 'center', justifyContent: 'center', direction: 'rtl' },
  innerRule: { position: 'absolute', borderWidth: StyleSheet.hairlineWidth, opacity: 0.7 },
  star: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  starNumber: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  choice: {
    minHeight: 66,
    borderRadius: radius.xl,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  spent: { opacity: 0.38 },
});
