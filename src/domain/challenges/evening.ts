import type { LocalDate } from '@/domain/shared/local-date';
import type { UserId } from '@/domain/social';

import { ChallengeRuleError } from './errors';
import { activeMemberOf, isDayInWindow } from './status';
import type { Challenge } from './types';
import { assertDay, assertEveningSurah, assertUserId } from './validation';

/**
 * A member read the surah on `day`. One reading counts per person and per evening, however many
 * times the surah is read. A day outside the challenge changes nothing.
 */
export function recordEveningRead(challenge: Challenge, userId: UserId, day: LocalDate): Challenge {
  assertEveningSurah(challenge, 'Counting an evening');
  assertUserId(userId, 'reader');
  assertDay(day, 'reading day');
  if (activeMemberOf(challenge, userId) === undefined) {
    throw new ChallengeRuleError('not-a-member', 'only a member reads for the challenge');
  }
  if (!isDayInWindow(challenge, day)) return challenge;
  if (challenge.eveningReads.some((read) => read.userId === userId && read.day === day)) {
    return challenge;
  }
  return { ...challenge, eveningReads: [...challenge.eveningReads, { userId, day }] };
}
