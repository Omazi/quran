import { addDays, parseLocalDate } from '@/domain/shared/local-date';

import { NO_BOND } from '../bond';
import { requestFriendship } from '../friendship';
import { createInvite } from '../invite';
import {
  REQUEST_RULES,
  canSendRequestToday,
  incomingRequestDelivery,
  isAccountHeldByReports,
  isRequestForgotten,
  isRequestSpike,
  requestByInvite,
} from '../request-rules';
import { SocialRuleError } from '../errors';

const TODAY = parseLocalDate('2026-12-01');
const OWNER = 'owner';
const TYPER = 'typer';
const HOUR = 60 * 60 * 1000;

function refusalOf(work: () => unknown): string | null {
  try {
    work();
    return null;
  } catch (error) {
    if (error instanceof SocialRuleError) return error.reason;
    throw error;
  }
}

describe('the starting numbers of the rules against abuse (owner, 1 December 2026)', () => {
  it('keeps the validated numbers in one place', () => {
    expect(REQUEST_RULES).toEqual({
      maxRequestsSentPerDay: 20,
      maxInviteUses: 10,
      maxPendingIncoming: 50,
      requestSpikePerHour: 10,
      pendingRequestTtlDays: 30,
      reportsToHoldAccount: 3,
      reportWindowDays: 7,
    });
  });
});

describe('requestByInvite: a code typed or scanned makes a request to accept (D94)', () => {
  const invite = createInvite(OWNER, 'ABCDEFGH', TODAY);

  it('makes a request from the person who typed it to the owner of the code', () => {
    const bond = requestByInvite(NO_BOND, invite, TYPER, TODAY, 0);
    expect(bond.friendship).toMatchObject({
      requesterId: TYPER,
      addresseeId: OWNER,
      status: 'pending',
    });
  });

  it('accepts at once when the owner had already asked the person who types it', () => {
    const asked = requestFriendship(NO_BOND, OWNER, TYPER, TODAY);
    expect(requestByInvite(asked, invite, TYPER, TODAY, 0).friendship?.status).toBe('accepted');
  });

  it('refuses a code used ten times: it goes out by itself', () => {
    expect(refusalOf(() => requestByInvite(NO_BOND, invite, TYPER, TODAY, 10))).toBe(
      'invite-used-up',
    );
    expect(refusalOf(() => requestByInvite(NO_BOND, invite, TYPER, TODAY, 9))).toBeNull();
  });

  it('refuses the owner’s own code and an expired code', () => {
    expect(refusalOf(() => requestByInvite(NO_BOND, invite, OWNER, TODAY, 0))).toBe(
      'invite-is-yours',
    );
    expect(refusalOf(() => requestByInvite(NO_BOND, invite, TYPER, addDays(TODAY, 8), 0))).toBe(
      'invite-expired',
    );
  });
});

describe('canSendRequestToday: 20 requests a day and per account', () => {
  it('lets the twentieth through, not the twenty-first', () => {
    expect(canSendRequestToday(19)).toBe(true);
    expect(canSendRequestToday(20)).toBe(false);
  });
});

describe('incomingRequestDelivery: at most 50 waiting, the rest without a sound', () => {
  it('tells the person until 50 requests wait', () => {
    expect(incomingRequestDelivery(49, false)).toBe('notify');
  });

  it('keeps the next ones silent, without a counter', () => {
    expect(incomingRequestDelivery(50, false)).toBe('silent');
  });

  it('keeps every new request silent while paused', () => {
    expect(incomingRequestDelivery(0, true)).toBe('silent');
  });
});

describe('isRequestSpike: ten requests or more in one hour', () => {
  const now = 10 * HOUR;
  it('sees a spike at ten requests within the last hour', () => {
    const arrivals = Array.from({ length: 10 }, (_, k) => now - k * 60_000);
    expect(isRequestSpike(arrivals, now)).toBe(true);
  });

  it('does not count what arrived more than an hour ago', () => {
    const arrivals = [...Array.from({ length: 9 }, () => now - 1000), now - HOUR - 1];
    expect(isRequestSpike(arrivals, now)).toBe(false);
  });
});

describe('isRequestForgotten: a request unanswered for 30 days is erased', () => {
  it('erases it on the thirtieth day', () => {
    expect(isRequestForgotten(TODAY, addDays(TODAY, 29))).toBe(false);
    expect(isRequestForgotten(TODAY, addDays(TODAY, 30))).toBe(true);
  });
});

describe('isAccountHeldByReports: three people in seven days', () => {
  it('holds an account reported by three different people within seven days', () => {
    const reports = [
      { reporterId: 'a', reportedOn: addDays(TODAY, -6) },
      { reporterId: 'b', reportedOn: addDays(TODAY, -1) },
      { reporterId: 'c', reportedOn: TODAY },
    ];
    expect(isAccountHeldByReports(reports, TODAY)).toBe(true);
  });

  it('counts one person once, and forgets reports older than seven days', () => {
    const reports = [
      { reporterId: 'a', reportedOn: TODAY },
      { reporterId: 'a', reportedOn: TODAY },
      { reporterId: 'b', reportedOn: TODAY },
      { reporterId: 'c', reportedOn: addDays(TODAY, -7) },
    ];
    expect(isAccountHeldByReports(reports, TODAY)).toBe(false);
  });
});
