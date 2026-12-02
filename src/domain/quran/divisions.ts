import {
  HALVES_PER_HIZB,
  HIZB_PER_JUZ,
  QUARTERS_PER_HIZB,
  type DivisionMark,
  type Divisions,
} from './types';

const QUARTERS_PER_HALF = QUARTERS_PER_HIZB / HALVES_PER_HIZB;

/** Margin mark of quarters 2, 3 and 4 of a hizb (index 0 is the hizb start, named apart). */
const MARK_OF_QUARTER_IN_HIZB: readonly DivisionMark[] = [
  'hizb',
  'quarter',
  'half',
  'threeQuarters',
];

/** Juz, hizb, quarter and half of the hizb for quarter `quarter` (1..240, already checked). */
export function divisionsOfQuarter(quarter: number): Divisions {
  const hizb = Math.ceil(quarter / QUARTERS_PER_HIZB);
  const quarterInHizb = quarter - (hizb - 1) * QUARTERS_PER_HIZB;
  return {
    juz: Math.ceil(hizb / HIZB_PER_JUZ),
    hizb,
    quarter,
    quarterInHizb,
    halfInHizb: Math.ceil(quarterInHizb / QUARTERS_PER_HALF),
  };
}

/** A hizb that opens a juz is named by its juz, as in the margin of the mushaf. */
export function markOfQuarter({ hizb, quarterInHizb }: Divisions): DivisionMark {
  const opensAJuz = quarterInHizb === 1 && hizb % HIZB_PER_JUZ === 1;
  if (opensAJuz) return 'juz';
  const mark = MARK_OF_QUARTER_IN_HIZB[quarterInHizb - 1];
  if (mark === undefined) throw new RangeError(`Invalid quarter in hizb: ${quarterInHizb}`);
  return mark;
}

/** Whole halves in `quarters` completed quarters of one hizb (0..4 gives 0..2). */
export function halvesIn(quarters: number): number {
  return Math.floor(quarters / QUARTERS_PER_HALF);
}
