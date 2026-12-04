import { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { getWritingDirection } from '../direction';
import { motion, pieceSizes, radius } from '../tokens';
import { useReducedMotion } from '../device-settings';
import { useColorValues } from '../use-colors';
import { veilColor } from './glass-rim';

/** A count of steps (the pages of the day's goal), or a share from 0 to 1 (a part being read). */
export type ThreadValue =
  | { readonly kind: 'counted'; readonly reached: number; readonly total: number }
  | { readonly kind: 'continuous'; readonly progress: number };

export interface ProgressThreadProps {
  value: ThreadValue;
  /** `horizontal` (default): it fills from the leading edge. `vertical`: from the top down. */
  orientation?: 'horizontal' | 'vertical';
  /** `regular` (5 points) or `thin` (3 points: in a bar, a card, a widget). Horizontal only. */
  weight?: 'regular' | 'thin';
  /**
   * A notch between two steps. Defaults to a count of at most `gaugeMostSteps` steps; a continuous
   * value has none.
   */
  hasNotches?: boolean;
  /** `water` (default), or `dry`: a garden without water, its fill in the decoration grey. */
  tone?: 'water' | 'dry';
  /** The water turns to gold once every step is reached (the reward). Defaults to true. */
  isGoldWhenComplete?: boolean;
  /** What is measured, for screen readers: "Arrosage du jour". */
  accessibilityLabel: string;
  /** The value in words, always written beside the thread too: "3 pages sur 5". */
  accessibilityValue: string;
  /**
   * The water moves to a new value instead of jumping (« la ligne avance », planche-02, D90): on a
   * spring with no bounce answering in 0.4 s; with Reduce Motion, a 0.2-second fade of its length.
   * Lying threads only.
   */
  animatesChange?: boolean;
  /**
   * What the water draws when it is behind `value` for a moment (the home's line waits for the
   * drop to land, D90). Screen readers always hear `value`: the state, not the picture.
   */
  drawnValue?: ThreadValue;
  /**
   * A share of the length (0 to 1) moved by a gesture, frame by frame on the UI thread: the water
   * follows it instead of `value` (the presentation's line follows the finger between two pages,
   * D98). Screen readers always hear `value`, the page it rests on. Lying threads only.
   */
  followedShare?: SharedValue<number>;
  /** Places the thread: its length when it stands (`height`), its margins. */
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export interface ThreadShape {
  /** The share of the channel that is water, 0 to 1. */
  readonly share: number;
  /** Where the notches sit, as shares of the length (none for a continuous value). */
  readonly notches: readonly number[];
  readonly isComplete: boolean;
}

/** The shape of the thread for a value: refuses what is not a progress (CONTRIBUTING › Code). */
export function threadShapeOf(value: ThreadValue, hasNotches?: boolean): ThreadShape {
  if (value.kind === 'continuous') {
    if (!(value.progress >= 0 && value.progress <= 1)) {
      throw new RangeError(
        `ProgressThread: progress must be between 0 and 1, got ${value.progress}`,
      );
    }
    return { share: value.progress, notches: [], isComplete: value.progress >= 1 };
  }
  const { reached, total } = value;
  if (!Number.isInteger(total) || total < 1) {
    throw new RangeError(
      `ProgressThread: total must be a whole number of at least 1, got ${total}`,
    );
  }
  if (!Number.isInteger(reached) || reached < 0) {
    throw new RangeError(
      `ProgressThread: reached must be a whole number of at least 0, got ${reached}`,
    );
  }
  const filled = Math.min(reached, total);
  const showsNotches = hasNotches ?? total <= pieceSizes.gaugeMostSteps;
  return {
    share: filled / total,
    notches: showsNotches ? Array.from({ length: total - 1 }, (_, k) => (k + 1) / total) : [],
    isComplete: filled === total,
  };
}

/**
 * The length of the water for a share, as the style wants it: a worklet, run on the UI runtime
 * each frame of the advance (D71: no captured name in a default parameter).
 */
export function threadLengthOf(share: number): `${number}%` {
  'worklet';
  return `${Math.min(1, Math.max(0, share)) * 100}%`;
}

/** Half the gold's light around the fill, as the mockup's `.fil.gold` glow. */
const GOLD_GLOW_ALPHA = 0.5;

/**
 * « Le fil d'eau » (ui-award, D88): the one progress of the app, from the day's pages on the home
 * garden to a part of a khatma and the margin of the reader. A channel, the water in it lit
 * towards its leading end with a spark of light where it stops, a notch between two steps, gold
 * once every step is reached (the reward: gold is never a button). A determinate bar that fills
 * from the leading edge, so from the right in Arabic (progress-indicators.md › Best practices:
 * "Progress bars include a track that fills from the leading side to the trailing side";
 * right-to-left.md › Controls); standing, it fills from the top. It pictures a value always
 * written beside it in words (accessibility.md › Vision: never colour alone): screen readers hear
 * it once, as one progress element. Two progressions never share a thread.
 */
export function ProgressThread({
  value,
  orientation = 'horizontal',
  weight = 'regular',
  hasNotches,
  tone = 'water',
  isGoldWhenComplete = true,
  animatesChange = false,
  drawnValue,
  followedShare,
  accessibilityLabel,
  accessibilityValue,
  style,
  testID,
}: ProgressThreadProps) {
  const colors = useColorValues();
  // The value is checked even when another is drawn: what is heard is never a wrong progress.
  const heard = threadShapeOf(value, hasNotches);
  const { share, notches, isComplete } =
    drawnValue === undefined ? heard : threadShapeOf(drawnValue, hasNotches);
  const isStanding = orientation === 'vertical';
  const sizes = pieceSizes.thread;
  const thickness = isStanding
    ? sizes.standingThickness
    : weight === 'thin'
      ? sizes.thinThickness
      : sizes.thickness;
  const spark = isStanding
    ? sizes.standingSpark
    : weight === 'thin'
      ? sizes.thinSpark
      : sizes.spark;
  const isGold = tone === 'water' && isGoldWhenComplete && isComplete;
  const isDry = tone === 'dry';
  const deep = isGold ? colors.goldB : colors.waterFill;
  const lit = isGold ? colors.goldA : colors.waterLight;
  const glow = isGold ? veilColor(colors.goldLight, GOLD_GLOW_ALPHA) : colors.waterGlow;
  // The light runs towards the leading end of the water: the end that moves.
  const towardsEnd = isStanding ? 180 : getWritingDirection() === 'rtl' ? 270 : 90;
  const accessibilityNumbers =
    value.kind === 'counted'
      ? { min: 0, max: value.total, now: Math.min(value.reached, value.total) }
      : { min: 0, max: 100, now: Math.round(heard.share * 100) };
  const length = threadLengthOf(share);
  const isMotionReduced = useReducedMotion();
  const isFollowing = followedShare !== undefined && !isStanding;
  const animates = (animatesChange || isFollowing) && !isStanding;
  const ownShare = useSharedValue(share);
  const shownShare = isFollowing ? followedShare : ownShare;
  useEffect(() => {
    // A followed share is moved by its gesture, never here.
    if (isFollowing) return;
    if (!animates) {
      shownShare.set(share);
      return;
    }
    const { lineResponseMs } = THREAD_ADVANCE;
    const reducedMs = motion.durationsMs.small;
    shownShare.set(
      isMotionReduced
        ? withTiming(share, { duration: reducedMs, easing: Easing.bezier(...motion.curves.out) })
        : withSpring(share, { duration: lineResponseMs, dampingRatio: 1 }),
    );
  }, [animates, isFollowing, share, isMotionReduced, shownShare]);
  // Empty, nothing is drawn: no spark of light at the start of a dry channel.
  const advancingStyle = useAnimatedStyle(() => ({
    width: threadLengthOf(shownShare.get()),
    opacity: shownShare.get() > 0 ? 1 : 0,
  }));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ ...accessibilityNumbers, text: accessibilityValue }}
      style={[
        isStanding ? { width: thickness } : { height: thickness },
        styles.channel,
        isStanding ? styles.standing : styles.lying,
        { backgroundColor: colors.waterTrack },
        style,
      ]}
      testID={testID}
    >
      {share > 0 || animates ? (
        <Animated.View
          testID={testID === undefined ? undefined : `${testID}-water`}
          style={[
            isStanding
              ? [styles.standingWater, { height: length }]
              : [styles.lyingWater, animates ? advancingStyle : { width: length }],
            isDry
              ? { backgroundColor: colors.inkFaint }
              : {
                  backgroundColor: deep,
                  backgroundImage: `linear-gradient(${towardsEnd}deg, ${deep}, ${lit})`,
                  boxShadow: `0px 0px ${sizes.glow}px ${glow}`,
                },
          ]}
        >
          {isDry ? null : (
            <View
              pointerEvents="none"
              testID={testID === undefined ? undefined : `${testID}-spark`}
              style={[
                styles.spark,
                isStanding
                  ? {
                      width: spark.thickness / 2,
                      height: spark.length / 2,
                      bottom: 0,
                      start: (thickness - spark.thickness / 2) / 2,
                    }
                  : {
                      width: spark.length / 2,
                      height: spark.thickness / 2,
                      end: 0,
                      top: (thickness - spark.thickness / 2) / 2,
                    },
                {
                  backgroundColor: lit,
                  boxShadow: `0px 0px ${spark.thickness / 2}px ${spark.thickness / 4}px ${lit}`,
                },
              ]}
            />
          )}
        </Animated.View>
      ) : null}
      {notches.map((at, index) => (
        <View
          key={at}
          pointerEvents="none"
          testID={testID === undefined ? undefined : `${testID}-notch-${index}`}
          style={[
            styles.notch,
            { backgroundColor: colors.threadNotch },
            isStanding
              ? {
                  top: `${at * 100}%`,
                  start: (thickness - sizes.notchLength) / 2,
                  width: sizes.notchLength,
                  height: sizes.notchWidth,
                  marginTop: -sizes.notchWidth / 2,
                }
              : {
                  start: `${at * 100}%`,
                  top: (thickness - sizes.notchLength) / 2,
                  width: sizes.notchWidth,
                  height: sizes.notchLength,
                  marginStart: -sizes.notchWidth / 2,
                },
          ]}
        />
      ))}
    </View>
  );
}

/** « La ligne avance » (D90): the spring's answer, and the fade that replaces it (Reduce Motion). */
const THREAD_ADVANCE = { lineResponseMs: 400 } as const;

const styles = StyleSheet.create({
  channel: { borderRadius: radius.full },
  lying: { alignSelf: 'stretch' },
  standing: { alignSelf: 'flex-start' },
  lyingWater: { position: 'absolute', top: 0, bottom: 0, start: 0, borderRadius: radius.full },
  standingWater: { position: 'absolute', top: 0, start: 0, end: 0, borderRadius: radius.full },
  spark: { position: 'absolute', borderRadius: radius.full },
  notch: { position: 'absolute', borderRadius: radius.full },
});
