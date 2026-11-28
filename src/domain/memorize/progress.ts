/**
 * What the person has reached in each surah: the best score of each step of the path. Kept on the
 * device as text; a damaged or foreign text reads as empty (keeping what is valid in it), because
 * losing a best score is better than refusing to open the screen. Nothing here touches the khatma
 * or the garden (D8).
 */
import { SURAH_COUNT } from '../quran';
import { MEMORIZE_STEPS, type MemorizeStep, type StepScores } from './path';

export interface MemorizeProgress {
  /** Best score of each step, by surah number. */
  readonly surahs: Readonly<Record<number, StepScores>>;
}

export const EMPTY_PROGRESS: MemorizeProgress = Object.freeze({ surahs: Object.freeze({}) });

const STORED_VERSION = 1;

function isScore(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;
}

function isSurah(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= SURAH_COUNT;
}

/** The best scores of a surah; `{}` when it was never practised. */
export function stepScoresOf(progress: MemorizeProgress, surah: number): StepScores {
  return progress.surahs[surah] ?? {};
}

/** The progress with `score` kept for this step if it beats the best. Throws for an impossible surah or score. */
export function recordStepScore(
  progress: MemorizeProgress,
  surah: number,
  step: MemorizeStep,
  score: number,
): MemorizeProgress {
  if (!isSurah(surah)) throw new RangeError(`No surah ${surah}`);
  if (!isScore(score)) throw new RangeError(`A score is from 0 to 1, got ${score}`);
  const scores = stepScoresOf(progress, surah);
  if ((scores[step] ?? -1) >= score) return progress;
  return { surahs: { ...progress.surahs, [surah]: { ...scores, [step]: score } } };
}

export function serializeProgress(progress: MemorizeProgress): string {
  return JSON.stringify({ version: STORED_VERSION, surahs: progress.surahs });
}

export function parseProgress(text: string | null): MemorizeProgress {
  if (text === null) return EMPTY_PROGRESS;
  let stored: unknown;
  try {
    stored = JSON.parse(text);
  } catch {
    return EMPTY_PROGRESS;
  }
  if (typeof stored !== 'object' || stored === null || Array.isArray(stored)) return EMPTY_PROGRESS;
  const { surahs } = stored as { surahs?: unknown };
  if (typeof surahs !== 'object' || surahs === null) return EMPTY_PROGRESS;
  const kept: Record<number, StepScores> = {};
  for (const [key, value] of Object.entries(surahs)) {
    const surah = Number(key);
    if (!isSurah(surah) || typeof value !== 'object' || value === null) continue;
    const scores: Partial<Record<MemorizeStep, number>> = {};
    for (const step of MEMORIZE_STEPS) {
      const score = (value as Record<string, unknown>)[step];
      if (isScore(score)) scores[step] = score;
    }
    if (Object.keys(scores).length > 0) kept[surah] = scores;
  }
  return { surahs: kept };
}
