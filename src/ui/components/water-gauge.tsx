import { StyleSheet, View } from 'react-native';

import { pieceSizes, radius } from '../tokens';
import { useColors } from '../use-colors';

/** A count of steps (the pages of the day's goal), or a share from 0 to 1 (a part being read). */
export type WaterGaugeValue =
  | { readonly kind: 'counted'; readonly reached: number; readonly total: number }
  | { readonly kind: 'continuous'; readonly progress: number };

export interface WaterGaugeProps {
  value: WaterGaugeValue;
  /** `water` (default), or `dry`: a garden without water, its fill in the decoration grey. */
  tone?: 'water' | 'dry';
  /** What is measured, for screen readers: "Arrosage du jour". */
  accessibilityLabel: string;
  /** The value in words, always written beside the gauge too: "5 pages sur 8". */
  accessibilityValue: string;
  testID?: string;
}

/** The share of the gauge that is water, and the steps when it is counted. */
function shapeOf(value: WaterGaugeValue): { share: number; steps?: number; reached?: number } {
  if (value.kind === 'continuous') {
    if (!(value.progress >= 0 && value.progress <= 1)) {
      throw new RangeError(`WaterGauge: progress must be between 0 and 1, got ${value.progress}`);
    }
    return { share: value.progress };
  }
  const { reached, total } = value;
  if (!Number.isInteger(total) || total < 1) {
    throw new RangeError(`WaterGauge: total must be a whole number of at least 1, got ${total}`);
  }
  if (!Number.isInteger(reached) || reached < 0) {
    throw new RangeError(
      `WaterGauge: reached must be a whole number of at least 0, got ${reached}`,
    );
  }
  const filled = Math.min(reached, total);
  return total > pieceSizes.gaugeMostSteps
    ? { share: filled / total }
    : { share: filled / total, steps: total, reached: filled };
}

/**
 * The water gauge (D74, design-system.jpg « L'eau : la seule progression »): every progress of
 * reading is water, in one channel. Counted (one step per page of the day's goal, 3 points apart)
 * or continuous (a share). A determinate bar that fills from the leading edge, so from the right
 * in Arabic (progress-indicators.md › Best practices; right-to-left.md › Controls). It pictures a
 * value written beside it in words: screen readers hear it once, as one progress element. Two
 * progressions never share a gauge.
 */
export function WaterGauge({
  value,
  tone = 'water',
  accessibilityLabel,
  accessibilityValue,
  testID,
}: WaterGaugeProps) {
  const colors = useColors();
  const { share, steps, reached } = shapeOf(value);
  const fill = tone === 'dry' ? colors.ink3 : colors.waterFill;
  const lip = tone === 'dry' ? colors.ink3 : colors.waterLight;
  const accessibilityNumbers =
    value.kind === 'counted'
      ? { min: 0, max: value.total, now: Math.min(value.reached, value.total) }
      : { min: 0, max: 100, now: Math.round(share * 100) };
  // Continuous, the water is a capsule in its channel; counted, the steps are cut square, as the
  // mockup masks one bar into steps (`.water.cut`).
  const water = (width: `${number}%`, isCapsule: boolean) => (
    <View style={[styles.fill, isCapsule && styles.capsule, { width, backgroundColor: fill }]}>
      <View style={[styles.lip, { backgroundColor: lip }]} />
    </View>
  );
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ ...accessibilityNumbers, text: accessibilityValue }}
      style={
        steps === undefined
          ? [styles.channel, { backgroundColor: colors.waterTrack }]
          : styles.steps
      }
      testID={testID}
    >
      {steps === undefined
        ? share > 0
          ? water(`${share * 100}%`, true)
          : null
        : Array.from({ length: steps }, (_, index) => (
            <View
              key={index}
              testID={testID === undefined ? undefined : `${testID}-step-${index}`}
              style={[styles.step, { backgroundColor: colors.waterTrack }]}
            >
              {index < (reached ?? 0) ? water('100%', false) : null}
            </View>
          ))}
    </View>
  );
}

const styles = StyleSheet.create({
  channel: {
    height: pieceSizes.gaugeHeight,
    borderRadius: radius.full,
    overflow: 'hidden',
    flexDirection: 'row',
    alignSelf: 'stretch',
  },
  steps: { flexDirection: 'row', columnGap: pieceSizes.gaugeStepGap, alignSelf: 'stretch' },
  step: { flex: 1, height: pieceSizes.gaugeHeight, overflow: 'hidden', flexDirection: 'row' },
  fill: { height: '100%', overflow: 'hidden' },
  capsule: { borderRadius: radius.full },
  lip: { height: pieceSizes.gaugeLip },
});
