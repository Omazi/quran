/**
 * The path of a surah: five steps, each harder than the one before (docs/ROADMAP.md, "le prof").
 * A step opens once the step before it reaches `passScore`.
 */
import { MEMORIZE_CONFIG } from './config';

export const MEMORIZE_STEPS = ['read', 'gaps', 'continue', 'which-verse', 'by-heart'] as const;
export type MemorizeStep = (typeof MEMORIZE_STEPS)[number];

/** Best score reached at each step, from 0 to 1; a step never done has none. */
export type StepScores = Readonly<Partial<Record<MemorizeStep, number>>>;

/** The steps open, in order: the first, then each one whose previous step passed. */
export function openSteps(best: StepScores): MemorizeStep[] {
  const open: MemorizeStep[] = [];
  for (const step of MEMORIZE_STEPS) {
    open.push(step);
    if ((best[step] ?? 0) < MEMORIZE_CONFIG.passScore) break;
  }
  return open;
}

/** Share of right answers in a round. Throws a RangeError for an empty round or impossible counts. */
export function scoreOf(right: number, total: number): number {
  if (!Number.isInteger(total) || total < 1)
    throw new RangeError(`A round has 1 question or more, got ${total}`);
  if (!Number.isInteger(right) || right < 0 || right > total) {
    throw new RangeError(`${right} right answers out of ${total} is impossible`);
  }
  return right / total;
}
