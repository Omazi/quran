import { compareLocalDates, daysBetween, type LocalDate } from '@/domain/shared/local-date';
import type { UserId } from '@/domain/social';

import { CHALLENGE_RULES } from './config';
import type { Challenge, ChallengePhase, EveningSurahChallenge, Member } from './types';
import { assertDay, assertUserId } from './validation';

/** The member still in, or undefined (a person who left, or never joined, is not in). */
export function activeMemberOf(challenge: Challenge, userId: UserId): Member | undefined {
  return challenge.members.find((member) => member.userId === userId && member.leftOn === null);
}

/** The people still in, in the order they joined. */
export function activeMembersOf(challenge: Challenge): readonly Member[] {
  return challenge.members.filter((member) => member.leftOn === null);
}

/**
 * Whether the challenge began: at least two people were in on its first day. Worked out from
 * the days people joined and left, so that it needs no stored "started" flag.
 */
function wasHeld(challenge: Challenge): boolean {
  const present = challenge.members.filter(
    (member) => member.leftOn === null || compareLocalDates(member.leftOn, challenge.startsOn) >= 0,
  );
  return present.length >= CHALLENGE_RULES.minParticipants;
}

/** The evenings read by at least one person, each day once, oldest first. */
export function eveningDaysOf(challenge: EveningSurahChallenge): readonly LocalDate[] {
  return [...new Set(challenge.eveningReads.map((read) => read.day))].sort();
}

/** The day the work was done: the last juz read, or the last evening of the goal. Else null. */
export function completedOn(challenge: Challenge): LocalDate | null {
  if (challenge.kind === 'group-khatma') return challenge.completedOn;
  const days = eveningDaysOf(challenge);
  return days.length >= challenge.durationDays ? (days[challenge.durationDays - 1] ?? null) : null;
}

/** The day a phase is looked at from: `today`, the phone's own. */
export function phaseOf(challenge: Challenge, today: LocalDate): ChallengePhase {
  assertDay(today, 'today');
  if (challenge.stoppedOn !== null) return 'stopped';
  if (compareLocalDates(today, challenge.startsOn) < 0) return 'planned';
  if (!wasHeld(challenge)) return 'not-held';
  const done = completedOn(challenge);
  if (done !== null && compareLocalDates(done, today) <= 0) return 'succeeded';
  return compareLocalDates(today, challenge.endsOn) <= 0 ? 'running' : 'not-kept';
}

/** Planned or running: parts can be taken, readings count. */
export function isOpen(challenge: Challenge, today: LocalDate): boolean {
  const phase = phaseOf(challenge, today);
  return phase === 'planned' || phase === 'running';
}

/** Whether the creator may offer "Continue": not kept, and not continued before. */
export function canExtendChallenge(
  challenge: Challenge,
  userId: UserId,
  today: LocalDate,
): boolean {
  assertUserId(userId, 'person');
  return (
    userId === challenge.creatorId &&
    challenge.extendedOn === null &&
    phaseOf(challenge, today) === 'not-kept'
  );
}

/** Days from the first day to `date`, both counted. */
export function dayCountFromStart(challenge: Challenge, date: LocalDate): number {
  return daysBetween(challenge.startsOn, date) + 1;
}

/** Whether a day can count in the challenge: from the first day to the last, or to the stop. */
export function isDayInWindow(challenge: Challenge, date: LocalDate): boolean {
  const lastDay =
    challenge.stoppedOn !== null && compareLocalDates(challenge.stoppedOn, challenge.endsOn) < 0
      ? challenge.stoppedOn
      : challenge.endsOn;
  return compareLocalDates(date, challenge.startsOn) >= 0 && compareLocalDates(date, lastDay) <= 0;
}
