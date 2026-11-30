import { WaterGauge } from './water-gauge';

export interface DottedProgressProps {
  /** Number of steps. */
  total: number;
  /** Steps reached, from 0 to `total`. */
  reached: number;
  /**
   * Ignored since D74: every progress is water (a friend's colour stays on their avatar).
   * @deprecated D74.
   */
  color?: 'action' | number;
  /** Ignored since D74: the gauge shows what is done, the words say what grows. @deprecated D74. */
  hasStepInProgress?: boolean;
  /** What is counted, for screen readers: "Hizb terminés". */
  accessibilityLabel: string;
  /** The value in words: "24 hizb sur 60". */
  accessibilityValue: string;
  testID?: string;
}

/**
 * @deprecated D74: use `WaterGauge`. The steps of a long count (the 60 hizb of a garden), drawn by
 * the water gauge: the dots are gone (redesign: « la jauge d'eau à la place des points »).
 */
export function DottedProgress({
  total,
  reached,
  accessibilityLabel,
  accessibilityValue,
  testID,
}: DottedProgressProps) {
  if (!Number.isInteger(reached) || reached > total) {
    throw new RangeError(`DottedProgress: reached must be a whole number from 0 to ${total}`);
  }
  return (
    <WaterGauge
      value={{ kind: 'counted', reached, total }}
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={accessibilityValue}
      testID={testID}
    />
  );
}
