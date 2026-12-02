import { parseLocalDate } from '@/domain/shared/local-date';

import {
  addAnswer,
  answerSummaryOf,
  isBatchDue,
  NO_ANSWERS,
  REQUEST_UNDO_SECONDS,
} from '../answer-batch';
import { requestsLayoutOf, splitRequests, type PendingRequest } from '../friends-model';

function request(userId: string, extra: Partial<PendingRequest> = {}): PendingRequest {
  return {
    userId,
    name: userId,
    sentOn: parseLocalDate('2026-12-01'),
    mutualCount: 0,
    sharedGroupName: null,
    ...extra,
  };
}

describe('requestsLayoutOf (recommandation.md, section 1, validated on 1 December 2026)', () => {
  it('shows nothing without a request', () => {
    expect(requestsLayoutOf(0, false)).toBe('none');
  });

  it('keeps the validated card for one request', () => {
    expect(requestsLayoutOf(1, false)).toBe('card');
  });

  it('shows one row per person for two or three requests', () => {
    expect(requestsLayoutOf(2, false)).toBe('rows');
    expect(requestsLayoutOf(3, false)).toBe('rows');
  });

  it('shows one line from four requests, whatever their number', () => {
    expect(requestsLayoutOf(4, false)).toBe('line');
    expect(requestsLayoutOf(128, false)).toBe('line');
  });

  it('shows the line while paused, as soon as one request waits', () => {
    expect(requestsLayoutOf(1, true)).toBe('line');
    expect(requestsLayoutOf(0, true)).toBe('none');
  });

  it('refuses a count that is not a whole number', () => {
    expect(() => requestsLayoutOf(-1, false)).toThrow(RangeError);
  });
});

describe('splitRequests: those one may know first', () => {
  it('puts a person with a friend or a group in common first, the others after', () => {
    const { known, others } = splitRequests([
      request('a'),
      request('b', { mutualCount: 2 }),
      request('c', { sharedGroupName: 'Famille' }),
    ]);
    expect(known.map((r) => r.userId)).toEqual(['b', 'c']);
    expect(others.map((r) => r.userId)).toEqual(['a']);
  });
});

describe('answer batch: « 3 proches ajoutés · Annuler », sent after six seconds', () => {
  it('waits six seconds after the last answer', () => {
    expect(REQUEST_UNDO_SECONDS).toBe(6);
    const one = addAnswer(NO_ANSWERS, { userId: 'a', answer: 'accept' }, 1_000);
    const two = addAnswer(one, { userId: 'b', answer: 'decline' }, 4_000);
    expect(isBatchDue(two, 9_999)).toBe(false);
    expect(isBatchDue(two, 10_000)).toBe(true);
  });

  it('counts what one message says', () => {
    let batch = NO_ANSWERS;
    batch = addAnswer(batch, { userId: 'a', answer: 'accept' }, 0);
    batch = addAnswer(batch, { userId: 'b', answer: 'accept' }, 0);
    batch = addAnswer(batch, { userId: 'c', answer: 'decline' }, 0);
    expect(answerSummaryOf(batch)).toEqual({ accepted: 2, declined: 1, blocked: 0 });
  });

  it('keeps the last answer given to one person', () => {
    let batch = addAnswer(NO_ANSWERS, { userId: 'a', answer: 'accept' }, 0);
    batch = addAnswer(batch, { userId: 'a', answer: 'decline' }, 0);
    expect(batch.answers).toEqual([{ userId: 'a', answer: 'decline' }]);
  });

  it('is never due when empty', () => {
    expect(isBatchDue(NO_ANSWERS, Number.MAX_SAFE_INTEGER)).toBe(false);
  });
});
