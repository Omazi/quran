import { addDays, type LocalDate } from '@/domain/shared/local-date';
import type { UserId } from '@/domain/social';
import type { HizbRanges } from '@/domain/memorial';

import { CHALLENGE_RULES } from './config';
import { ChallengeRuleError } from './errors';
import { releaseUnreadParts } from './khatma-parts';
import { activeMemberOf, canExtendChallenge, isOpen, phaseOf } from './status';
import type { Challenge } from './types';
import { assertDay, assertUserId, assertWhole } from './validation';

/**
 * The creator stops the challenge for everyone. The others receive one neutral sentence from the
 * server; what was read stays read in each garden. Refused once it is over, and a challenge not
 * kept needs no stopping: nobody continues it, that is all.
 */
export function stopChallenge(challenge: Challenge, userId: UserId, today: LocalDate): Challenge {
  assertUserId(userId, 'person');
  assertDay(today, 'today');
  if (userId !== challenge.creatorId) {
    throw new ChallengeRuleError('not-the-creator', 'only the creator stops a challenge');
  }
  if (!isOpen(challenge, today)) {
    throw new ChallengeRuleError('challenge-over', 'this challenge is over already');
  }
  return { ...challenge, stoppedOn: today };
}

/**
 * A member leaves, without a message to the others. In a khatma the juz not read to their end
 * become free; those read stay read. The creator does not leave: they stop the challenge.
 * Nobody who left is invited again to the same challenge.
 */
export function leaveChallenge(
  challenge: Challenge,
  userId: UserId,
  today: LocalDate,
  ranges: HizbRanges,
): Challenge {
  assertUserId(userId, 'person');
  assertDay(today, 'today');
  if (activeMemberOf(challenge, userId) === undefined) {
    throw new ChallengeRuleError('not-a-member', 'only a member leaves');
  }
  if (userId === challenge.creatorId) {
    throw new ChallengeRuleError('creator-must-stop', 'the creator stops the challenge instead');
  }
  if (!isOpen(challenge, today)) {
    throw new ChallengeRuleError('challenge-over', 'this challenge is over');
  }
  const members = challenge.members.map((member) =>
    member.userId === userId ? { ...member, leftOn: today } : member,
  );
  const left: Challenge = { ...challenge, members };
  return left.kind === 'group-khatma' ? releaseUnreadParts(left, userId, ranges) : left;
}

/**
 * "Continue 10 days": the creator gives a challenge not kept `days` more days (10 at most),
 * counted from today, once. The parts keep their readers; what was read stays read. Pages
 * read between the last day and today are not counted here: they count in the gardens.
 */
export function extendChallenge(
  challenge: Challenge,
  userId: UserId,
  today: LocalDate,
  days: number,
): Challenge {
  assertWhole(days, 1, Number.MAX_SAFE_INTEGER, 'The days of an extension');
  assertUserId(userId, 'person');
  assertDay(today, 'today');
  if (days > CHALLENGE_RULES.maxExtensionDays) {
    throw new ChallengeRuleError(
      'extension-too-long',
      `a challenge goes on ${CHALLENGE_RULES.maxExtensionDays} days at most`,
    );
  }
  if (userId !== challenge.creatorId) {
    throw new ChallengeRuleError('not-the-creator', 'only the creator continues a challenge');
  }
  if (challenge.extendedOn !== null) {
    throw new ChallengeRuleError('already-extended', 'a challenge is continued once');
  }
  if (!canExtendChallenge(challenge, userId, today)) {
    throw new ChallengeRuleError(
      'cannot-extend',
      `a challenge ${phaseOf(challenge, today)} goes on no more`,
    );
  }
  return { ...challenge, endsOn: addDays(today, days), extendedOn: today };
}
