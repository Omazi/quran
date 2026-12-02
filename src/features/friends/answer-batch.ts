import type { UserId } from '@/domain/social';

/**
 * The answers to friend requests that wait before they are sent (recommandation.md, section 2,
 * validated on 1 December 2026): « Annuler est un vrai annuler », nothing reaches the server
 * before six seconds have passed since the last answer, so no one receives "accepted" then
 * "removed". Pure: the time is given. Not wired to a screen yet: the page « Demandes » waits for
 * the server (D94).
 */

/** Seconds an answer can still be taken back, counted from the last answer. */
export const REQUEST_UNDO_SECONDS = 6;

const MILLISECONDS_PER_SECOND = 1000;

export type RequestAnswer = 'accept' | 'decline' | 'block';

export interface PendingAnswer {
  readonly userId: UserId;
  readonly answer: RequestAnswer;
}

export interface AnswerBatch {
  readonly answers: readonly PendingAnswer[];
  /** When the last answer was given (milliseconds); null when the batch is empty. */
  readonly lastAt: number | null;
}

export const NO_ANSWERS: AnswerBatch = Object.freeze({ answers: [], lastAt: null });

/** One more answer; a second answer to the same person replaces the first. */
export function addAnswer(batch: AnswerBatch, answer: PendingAnswer, now: number): AnswerBatch {
  return {
    answers: [...batch.answers.filter((kept) => kept.userId !== answer.userId), answer],
    lastAt: now,
  };
}

/** Six seconds after the last answer, the batch is sent. */
export function isBatchDue(batch: AnswerBatch, now: number): boolean {
  return (
    batch.lastAt !== null &&
    batch.answers.length > 0 &&
    now - batch.lastAt >= REQUEST_UNDO_SECONDS * MILLISECONDS_PER_SECOND
  );
}

/** What the one message counts: « 3 ajoutés, 1 refusée ». */
export function answerSummaryOf(batch: AnswerBatch): {
  accepted: number;
  declined: number;
  blocked: number;
} {
  const count = (kind: RequestAnswer) =>
    batch.answers.filter((answer) => answer.answer === kind).length;
  return { accepted: count('accept'), declined: count('decline'), blocked: count('block') };
}
