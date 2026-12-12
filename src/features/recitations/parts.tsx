import { Pressable, StyleSheet, View } from 'react-native';

import type { Reciter } from '@/domain/audio';
import {
  AmiriBoldText,
  AppText,
  Icon,
  fadedColor,
  ltrFigure,
  ReciterSeal,
  getWritingDirection,
  quranTextStyles,
  readerShapes,
  recitationShapes,
  stateOpacity,
  useColors,
  useColorValues,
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
  const { fontSize, lineHeight, ramp } = quranTextStyles[variant];
  return (
    <AmiriBoldText
      dynamicTypeRamp={ramp}
      numberOfLines={numberOfLines}
      testID={testID}
      fontSize={fontSize}
      lineHeight={lineHeight}
      style={[{ color: colors[color] }, align === 'center' ? styles.centre : styles.start]}
    >
      {name}
    </AmiriBoldText>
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
  tone = 'action',
  testID,
}: {
  isPlaying: boolean;
  size: number;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /**
   * `action`: the one green control of the glass bar. `tooled`: on the reader's leather binding
   * (D148), a rule of gold round a faint wash and the symbol in gold, as « Réciter » beside it.
   */
  tone?: 'action' | 'tooled';
  testID: string;
}) {
  const colors = useColors();
  const { ornament } = useColorValues();
  const isTooled = tone === 'tooled';
  const tooled = {
    borderWidth: readerShapes.mushaf.reciteRule,
    borderColor: fadedColor(ornament, readerShapes.mushaf.reciteRuleOpacity),
    backgroundColor: fadedColor(ornament, readerShapes.mushaf.reciteWash),
  };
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
        isTooled && tooled,
        pressed && (isTooled ? styles.pressed : { backgroundColor: colors.actionPress }),
        disabled && styles.disabled,
      ]}
    >
      <Icon
        symbol={isPlaying ? SYMBOLS.pause : SYMBOLS.play}
        textStyle={size > recitationShapes.barButton ? 'title1' : 'headline'}
        color={isTooled ? 'ornament' : 'onAction'}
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
  isBare = false,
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
  /** Without its well: on the reader's leather binding (D148), the symbol alone. */
  isBare?: boolean;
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
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: isBare ? undefined : colors.glassWell,
        },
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
