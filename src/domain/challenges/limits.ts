import { compareLocalDates, daysBetween, type LocalDate } from '@/domain/shared/local-date';
import type { UserId } from '@/domain/social';

import { CHALLENGE_RULES } from './config';
import { activeMemberOf, isOpen } from './status';
import type { Challenge, Invitation, InvitationSeenByCreator } from './types';
import { assertCount, assertDay, assertUserId } from './validation';

/** Whether one more challenge may be created today, `createdToday` having been already. */
export function canCreateChallengeToday(createdToday: number): boolean {
  assertCount(createdToday, 'The challenges created today');
  return createdToday < CHALLENGE_RULES.maxChallengesCreatedPerDay;
}

/**
 * Whether an invitation nobody answered is forgotten: from the first day of the challenge, or 7
 * days after it was sent, whichever comes first. It is also the day the creator may invite the
 * same person again, whatever the person answered.
 */
export function isInvitationExpired(
  invitation: Invitation,
  challenge: Challenge,
  today: LocalDate,
): boolean {
  assertDay(today, 'today');
  return (
    compareLocalDates(today, challenge.startsOn) >= 0 ||
    daysBetween(invitation.invitedOn, today) >= CHALLENGE_RULES.invitationLifetimeDays
  );
}

/**
 * What the creator is told of an invitation: joined, waiting, or forgotten. A refusal is
 * "waiting", exactly as silence is, until the invitation is forgotten: nobody tells the creator.
 */
export function invitationSeenByCreator(
  invitation: Invitation,
  challenge: Challenge,
  today: LocalDate,
): InvitationSeenByCreator {
  if (invitation.answer === 'accepted') return 'joined';
  return isInvitationExpired(invitation, challenge, today) ? 'lapsed' : 'waiting';
}

/**
 * How a new invitation reaches its addressee, `pending` waiting already: told, or silent while
 * the requests are paused (one switch for both) or beyond the 10 that wait.
 */
export function incomingInvitationDelivery(
  pending: number,
  isPaused: boolean,
): 'notify' | 'silent' {
  assertCount(pending, 'The invitations waiting');
  return isPaused || pending >= CHALLENGE_RULES.maxPendingIncoming ? 'silent' : 'notify';
}

/** The invitations a person has to answer: not answered, not forgotten, in a challenge not stopped. */
export function countPendingInvitations(
  challenges: readonly Challenge[],
  userId: UserId,
  today: LocalDate,
): number {
  assertUserId(userId, 'person');
  return challenges.filter(
    (challenge) =>
      challenge.stoppedOn === null &&
      challenge.invitations.some(
        (invitation) =>
          invitation.inviteeId === userId &&
          invitation.answer === null &&
          !isInvitationExpired(invitation, challenge, today),
      ),
  ).length;
}

/** The challenges planned or running where the person is in: the 3 at most of the rules. */
export function countActiveChallenges(
  challenges: readonly Challenge[],
  userId: UserId,
  today: LocalDate,
): number {
  assertUserId(userId, 'person');
  return challenges.filter(
    (challenge) => activeMemberOf(challenge, userId) !== undefined && isOpen(challenge, today),
  ).length;
}
