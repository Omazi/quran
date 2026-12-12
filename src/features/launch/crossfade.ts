/**
 * How much of drawing `index` shows when a value stands at `value` among the values its drawings
 * were made at (`steps`, increasing): the two drawings around it share it (`blend`), or the one
 * after it stays whole under the one before it, which fades out over it (`over`: the clouds,
 * whose pictures are nested, make_clouds.py). Below the first step, the first drawing alone;
 * past the last, the last alone (`blend`) or nothing (`over`).
 */
export function crossfade(
  steps: readonly number[],
  index: number,
  value: number,
  mode: 'blend' | 'over',
): number {
  'worklet';
  const last = steps.length - 1;
  const first = steps[0] ?? 0;
  const end = steps[last] ?? 0;
  if (value <= first) return index === 0 ? 1 : 0;
  if (value >= end) return mode === 'blend' && index === last ? 1 : 0;
  let lower = 0;
  while (lower < last - 1 && value > (steps[lower + 1] ?? 0)) lower += 1;
  const from = steps[lower] ?? 0;
  const to = steps[lower + 1] ?? 0;
  const share = (value - from) / (to - from);
  if (index === lower) return 1 - share;
  if (index === lower + 1) return mode === 'blend' ? share : 1;
  return 0;
}
