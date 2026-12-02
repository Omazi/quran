import { compareLocalDates, daysBetween, type LocalDate } from '@/domain/shared/local-date';

import { assertBondBetween, type Bond } from './bond';
import { SocialRuleError } from './errors';
import { requestFriendship } from './friendship';
import type { Invite, UserId } from './types';
import { assertId, assertLocalDate } from './validation';

/**
 * Friend requests at scale (decided by the owner on 1 December 2026, D94;
 * /home/claude/gen/invitations/recommandation.md, sections 4 and 5). A code typed or scanned makes
 * a request to accept, no longer a friend at once; the starting numbers of the rules against
 * abuse. The server keeps the same numbers in its own checks (they are counted there, like the
 * failed tries of a code): changing one here means changing it there.
 *
 * Pure and not wired yet: the app still calls `acceptInvite` until the server has the requests,
 * the counts and the reports (D94). Nothing of it shows while the server is off.
 */
export const REQUEST_RULES = Object.freeze({
  /** Requests one account may send in a day. */
  maxRequestsSentPerDay: 20,
  /** Uses of one code, after which it goes out by itself (it lives 7 days at most already). */
  maxInviteUses: 10,
  /** Requests waiting for one person; beyond, the new ones wait without a sound or a counter. */
  maxPendingIncoming: 50,
  /** Requests in one hour from which the page « Demandes » says a spike calmly. */
  requestSpikePerHour: 10,
  /** Days after which a request nobody answered is erased. */
  pendingRequestTtlDays: 30,
  /** Different people who report an account within the window: its requests stop arriving. */
  reportsToHoldAccount: 3,
  reportWindowDays: 7,
});

const HOUR_MS = 60 * 60 * 1000;

/**
 * `requesterId` types or scans the code of `invite`, used `usesSoFar` times already: a request to
 * its owner, who accepts or declines it. When the owner had already asked the person, the two
 * become friends at once (rule 2: a request answered by the other's request). Refused when the
 * code is the person's own, expired or used up, or when a rule of requests says no (a block, a
 * request already sent, a refusal less than seven days old).
 */
export function requestByInvite(
  bond: Bond,
  invite: Invite,
  requesterId: UserId,
  today: LocalDate,
  usesSoFar: number,
): Bond {
  assertId(requesterId, 'requester');
  assertLocalDate(today, 'today');
  if (!Number.isInteger(usesSoFar) || usesSoFar < 0) {
    throw new RangeError(`Invalid number of uses of a code: ${usesSoFar}`);
  }
  if (invite.ownerId === requesterId) {
    throw new SocialRuleError('invite-is-yours', 'a code is for someone else');
  }
  if (compareLocalDates(today, invite.expiresOn) > 0) {
    throw new SocialRuleError('invite-expired', 'this code is no longer valid');
  }
  if (usesSoFar >= REQUEST_RULES.maxInviteUses) {
    throw new SocialRuleError(
      'invite-used-up',
      `a code works ${REQUEST_RULES.maxInviteUses} times, then goes out`,
    );
  }
  assertBondBetween(bond, requesterId, invite.ownerId);
  return requestFriendship(bond, requesterId, invite.ownerId, today);
}

/** Whether one more request may leave today, `sentToday` having left already. */
export function canSendRequestToday(sentToday: number): boolean {
  return sentToday < REQUEST_RULES.maxRequestsSentPerDay;
}

/**
 * How a new request reaches its addressee, `pending` waiting already: told (one notification per
 * spike, decided by the server), or silent while paused or beyond the 50 that wait.
 */
export function incomingRequestDelivery(pending: number, isPaused: boolean): 'notify' | 'silent' {
  return isPaused || pending >= REQUEST_RULES.maxPendingIncoming ? 'silent' : 'notify';
}

/** Ten requests or more in the last hour (instants in milliseconds, `now` given). */
export function isRequestSpike(arrivals: readonly number[], now: number): boolean {
  const recent = arrivals.filter((instant) => instant <= now && now - instant < HOUR_MS);
  return recent.length >= REQUEST_RULES.requestSpikePerHour;
}

/** A request nobody answered for 30 days is erased. */
export function isRequestForgotten(sentOn: LocalDate, today: LocalDate): boolean {
  return daysBetween(sentOn, today) >= REQUEST_RULES.pendingRequestTtlDays;
}

export interface RequestReport {
  readonly reporterId: UserId;
  readonly reportedOn: LocalDate;
}

/** Three different people in the last seven days (today counted): the account's requests stop. */
export function isAccountHeldByReports(
  reports: readonly RequestReport[],
  today: LocalDate,
): boolean {
  const reporters = new Set(
    reports
      .filter((report) => {
        const age = daysBetween(report.reportedOn, today);
        return age >= 0 && age < REQUEST_RULES.reportWindowDays;
      })
      .map((report) => report.reporterId),
  );
  return reporters.size >= REQUEST_RULES.reportsToHoldAccount;
}
