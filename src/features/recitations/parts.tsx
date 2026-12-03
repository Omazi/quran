import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Reciter } from '@/domain/audio';
import {
  AppText,
  Icon,
  ltrFigure,
  ReciterSeal,
  getWritingDirection,
  quranTextStyles,
  recitationShapes,
  stateOpacity,
  useColors,
  type IconColorRole,
  type IconSymbol,
} from '@/ui';

import { RECITER_SEALS } from './reciter-seals';

export const SYMBOLS = {
  play: { ios: 'play.fill', android: 'play_arrow' },
  pause: { ios: 'pause.fill', android: 'pause' },
  previous: { ios: 'backward.end.fill', android: 'skip_previous' },
  next: { ios: 'forward.end.fill', android: 'skip_next' },
  repeat: { ios: 'repeat', android: 'repeat' },
  listen: { ios: 'headphones', android: 'headphones' },
  offline: { ios: 'wifi.slash', android: 'wifi_off' },
  wifi: { ios: 'wifi', android: 'wifi' },
  download: { ios: 'arrow.down.circle', android: 'download' },
  downloaded: { ios: 'checkmark.circle.fill', android: 'check_circle' },
  pauseDownload: { ios: 'pause.circle', android: 'pause_circle' },
  resume: { ios: 'arrow.clockwise', android: 'refresh' },
  cancel: { ios: 'xmark', android: 'close' },
  check: { ios: 'checkmark', android: 'check' },
} as const satisfies Record<string, IconSymbol>;

/** The seal of a reciter (`ReciterSeal`), drawn with its own star. */
export function SealOf({
  reciter,
  size,
  ground,
  testID,
}: {
  reciter: Reciter;
  size: number;
  ground?: 'paper' | 'deep';
  testID?: string;
}) {
  const { points, step } = RECITER_SEALS[reciter.id];
  return <ReciterSeal points={points} step={step} size={size} ground={ground} testID={testID} />;
}

type NameStyle = 'reciterName' | 'reciterNameBar' | 'reciterNameHero' | 'reciterNameLarge';

/**
 * A reciter's Arabic name, in the face of the Arabic titles (never the Quran's), right to left,
 * heard in Arabic. It grows with the person's text size.
 */
export function ArabicName({
  name,
  variant,
  color = 'ink',
  align = 'center',
  numberOfLines,
  testID,
}: {
  name: string;
  variant: NameStyle;
  color?: 'ink' | 'actionInk' | 'glassInk';
  align?: 'center' | 'start';
  numberOfLines?: number;
  testID?: string;
}) {
  const colors = useColors();
  const { fontFamily, fontSize, lineHeight, ramp } = quranTextStyles[variant];
  return (
    <Text
      accessibilityLanguage="ar"
      dynamicTypeRamp={ramp}
      numberOfLines={numberOfLines}
      testID={testID}
      style={[
        styles.arabic,
        { fontFamily, fontSize, lineHeight, color: colors[color] },
        align === 'center' ? styles.centre : styles.start,
      ]}
    >
      {name}
    </Text>
  );
}

/**
 * The one green button of the bar and of the player: play or pause (liquid-glass.md › Color on
 * glass: colour the background of the primary action). Round, at least 44 points.
 */
export function PlayButton({
  isPlaying,
  size,
  label,
  onPress,
  disabled = false,
  testID,
}: {
  isPlaying: boolean;
  size: number;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  testID: string;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.round,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.action },
        pressed && { backgroundColor: colors.actionPress },
        disabled && styles.disabled,
      ]}
    >
      <Icon
        symbol={isPlaying ? SYMBOLS.pause : SYMBOLS.play}
        textStyle={size > recitationShapes.barButton ? 'title1' : 'headline'}
        color="onAction"
      />
    </Pressable>
  );
}

/**
 * A round button in a well (previous, next, repeat, the actions of a download): the system's
 * symbol in ink, 44 points at least. Previous and next take the reading order in Arabic
 * (right-to-left.md › Controls: flip controls that access items in a fixed order).
 */
export function WellButton({
  symbol,
  label,
  onPress,
  size = recitationShapes.barButton,
  disabled = false,
  followsReadingOrder = false,
  color = 'ink',
  badge,
  testID,
}: {
  symbol: IconSymbol;
  label: string;
  onPress: () => void;
  size?: number;
  disabled?: boolean;
  followsReadingOrder?: boolean;
  color?: IconColorRole;
  badge?: string;
  testID: string;
}) {
  const colors = useColors();
  const isMirrored = followsReadingOrder && getWritingDirection() === 'rtl';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.round,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.glassWell },
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <View style={isMirrored ? styles.mirrored : undefined}>
        <Icon
          symbol={symbol}
          textStyle={size > recitationShapes.barButton ? 'title3' : 'body'}
          color={color}
        />
      </View>
      {badge === undefined ? null : (
        <View style={[styles.badge, { backgroundColor: colors.action }]} testID={`${testID}-badge`}>
          <AppText variant="caption" emphasized color="onAction" style={ltrFigure}>
            {badge}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

const S = recitationShapes;

const styles = StyleSheet.create({
  arabic: { writingDirection: 'rtl' },
  centre: { textAlign: 'center' },
  start: { textAlign: 'auto' },
  round: { alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: stateOpacity.pressed },
  disabled: { opacity: stateOpacity.disabled },
  mirrored: { transform: [{ scaleX: -1 }] },
  badge: {
    position: 'absolute',
    top: 0,
    end: 0,
    minWidth: S.repeatBadge,
    height: S.repeatBadge,
    borderRadius: S.repeatBadge / 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: S.repeatBadge / 4,
  },
});
