/**
 * Helpers shared by the challenge tests. Not part of the module's API.
 */
import { STRUCTURE } from '@/domain/quran/test-support/quran-test-kit';
import { addDays, parseLocalDate, type LocalDate } from '@/domain/shared/local-date';
import { NO_BOND, type Bond } from '@/domain/social';

import {
  acceptInvitation,
  ChallengeRuleError,
  createChallenge,
  type Challenge,
  type ChallengeRefusal,
  type Invitee,
  type NewChallenge,
} from '../index';

export function day(value: string): LocalDate {
  return parseLocalDate(value);
}

/** A Friday. Challenges of the tests start the next day, a Saturday. */
export const TODAY = day('2026-12-04');
export const START = addDays(TODAY, 1);

export const OMAR = 'user-omar';
export const SARAH = 'user-sarah';
export const MUSTAPHA = 'user-mustapha';
export const KHADIJA = 'user-khadija';
export const STRANGER = 'user-stranger';

export const RANGES = STRUCTURE.hizbPageRanges();

/** Values the types forbid but damaged data can bring. */
export const IMPOSSIBLE_DAY = '2026-02-30' as LocalDate;
export const NOT_TEXT = 7 as unknown as string;

export const NOTHING_YET = { activeChallenges: 0, createdToday: 0 } as const;

/** Two people who are friends, whoever asked. */
export function friendsBond(first: string, second: string): Bond {
  return {
    friendship: {
      requesterId: first,
      addresseeId: second,
      status: 'accepted',
      createdOn: day('2026-11-01'),
      respondedOn: day('2026-11-02'),
    },
    blocks: [],
  };
}

export function blockedBond(blocker: string, blocked: string): Bond {
  return {
    friendship: null,
    blocks: [{ blockerId: blocker, blockedId: blocked, createdOn: day('2026-11-03') }],
  };
}

export function pendingBond(from: string, to: string): Bond {
  return {
    friendship: {
      requesterId: from,
      addresseeId: to,
      status: 'pending',
      createdOn: day('2026-11-03'),
      respondedOn: null,
    },
    blocks: [],
  };
}

export function friend(userId: string, creatorId: string = OMAR): Invitee {
  return { userId, bond: friendsBond(creatorId, userId) };
}

export { NO_BOND };

export function newKhatma(overrides: Partial<NewChallenge> = {}): NewChallenge {
  return {
    kind: 'group-khatma',
    id: 'challenge-1',
    name: 'Khatma de la famille',
    creatorId: OMAR,
    today: TODAY,
    startsOn: START,
    durationDays: 30,
    invitees: [friend(SARAH), friend(MUSTAPHA)],
    load: NOTHING_YET,
    ...overrides,
  } as NewChallenge;
}

export function newEveningSurah(overrides: Partial<NewChallenge> = {}): NewChallenge {
  return {
    kind: 'evening-surah',
    id: 'challenge-2',
    name: 'Al-Mulk, le soir',
    creatorId: OMAR,
    today: TODAY,
    startsOn: START,
    durationDays: 7,
    surah: 67,
    invitees: [friend(SARAH)],
    load: NOTHING_YET,
    ...overrides,
  } as NewChallenge;
}

/** A khatma with Omar (creator), Sarah and Mustapha who all accepted on the day of the invitation. */
export function acceptedKhatma(overrides: Partial<NewChallenge> = {}): Challenge {
  const created = createChallenge(newKhatma(overrides));
  return created.invitations.reduce(
    (current, invitation) => acceptInvitation(current, invitation.inviteeId, TODAY, 0),
    created,
  );
}

export function acceptedEveningSurah(overrides: Partial<NewChallenge> = {}): Challenge {
  const created = createChallenge(newEveningSurah(overrides));
  return created.invitations.reduce(
    (current, invitation) => acceptInvitation(current, invitation.inviteeId, TODAY, 0),
    created,
  );
}

/** The pages of a whole juz. */
export function juzPages(juz: number): number[] {
  const first = STRUCTURE.hizbPageRange(juz * 2 - 1).firstPage;
  const last = STRUCTURE.hizbPageRange(juz * 2).lastPage;
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}

/** Checks that a rule of the module says no, and why: any other error fails the test. */
export function expectRefusal(action: () => unknown, reason: ChallengeRefusal): void {
  let thrown: unknown = null;
  try {
    action();
  } catch (error) {
    thrown = error;
  }
  expect(thrown).toBeInstanceOf(ChallengeRuleError);
  expect((thrown as ChallengeRuleError).reason).toBe(reason);
}
