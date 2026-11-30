import { WaterGauge } from './water-gauge';

export interface SegmentProgressProps {
  /** Number of steps: one each (the pages of the day's goal). */
  total: number;
  /** Steps reached, from 0; more than `total` fills every step. */
  reached: number;
  /** What is counted, for screen readers: "Arrosage du jour". */
  accessibilityLabel: string;
  /** The value in words: "5 pages sur 8". */
  accessibilityValue: string;
  testID?: string;
}

/**
 * @deprecated D74: use `WaterGauge` with a counted value. The day's pages, drawn by the water
 * gauge, counted (a long count is drawn continuous).
 */
export function SegmentProgress({ total, reached, ...rest }: SegmentProgressProps) {
  return <WaterGauge value={{ kind: 'counted', reached, total }} {...rest} />;
}
