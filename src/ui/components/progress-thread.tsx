import { StyleSheet, View } from 'react-native';

import { memorialShapes, radius } from '../tokens';
import { useColors } from '../use-colors';

export interface ProgressThreadProps {
  /** From 0 to 1; values outside are refused. */
  progress: number;
  /** What it measures, for screen readers: "Ta part : juz 16". */
  accessibilityLabel: string;
  /** The value in words: "9 pages sur 20". */
  accessibilityValue: string;
  testID?: string;
}

/**
 * The thread of water of a part being read (lire-pour-un-defunt `.thread`): a determinate bar
 * that fills from the leading edge, so in right-to-left from the right (progress-indicators.md ›
 * Best practices: a determinate indicator; right-to-left.md › Controls). Its value is always
 * written beside it; screen readers hear it as one progress element.
 */
export function ProgressThread({
  progress,
  accessibilityLabel,
  accessibilityValue,
  testID,
}: ProgressThreadProps) {
  if (!(progress >= 0 && progress <= 1)) {
    throw new RangeError(`ProgressThread: progress must be between 0 and 1, got ${progress}`);
  }
  const colors = useColors();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: accessibilityValue }}
      style={[styles.track, { backgroundColor: colors.waterTrack }]}
      testID={testID}
    >
      <View
        style={[styles.fill, { backgroundColor: colors.waterFill, width: `${progress * 100}%` }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: memorialShapes.threadHeight,
    borderRadius: radius.full,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  fill: { height: '100%', borderRadius: radius.full },
});
