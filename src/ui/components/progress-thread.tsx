import { WaterGauge } from './water-gauge';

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
 * @deprecated D74: use `WaterGauge` with a continuous value. The thread of water of a part being
 * read, drawn by the water gauge.
 */
export function ProgressThread({ progress, ...rest }: ProgressThreadProps) {
  return <WaterGauge value={{ kind: 'continuous', progress }} {...rest} />;
}
