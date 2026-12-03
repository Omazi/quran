import {
  MEMORIAL_CONFIG,
  MemorialRefusalError,
  createMemorialKhatma,
  isShareDone,
  recordMemorialPage,
  takeJuz,
  type HizbRanges,
  type HizbShare,
  type MemorialKhatma,
} from '@/domain/memorial';
import { PAGE_COUNT } from '@/domain/quran/types';
import type { LocalDate } from '@/domain/shared/local-date';
import type { UserId } from '@/domain/social';

import { MEMORIAL_PLACEHOLDER } from './config';
import { ChallengeRuleError } from './errors';
import { activeMemberOf, isDayInWindow, isOpen } from './status';
import type { Challenge, GroupKhatmaChallenge } from './types';
import { assertDay, assertKhatma, assertUserId, assertWhole } from './validation';

/**
 * The parts of a group khatma are those of the memorial khatma ("Lire pour un défunt", D59): the
 * 60 hizb, a juz being its two hizb. The memorial rules (take, count a page once, complete) are
 * reused as they are; this file only hands them a khatma and takes back the shares.
 */

/** The 60 free hizb of a new khatma, made by the memorial rules. */
export function emptyShares(creatorId: UserId, createdOn: LocalDate): readonly HizbShare[] {
  return createMemorialKhatma({
    id: 'challenge',
    inviteCode: MEMORIAL_PLACEHOLDER.inviteCode,
    deceasedName: MEMORIAL_PLACEHOLDER.name,
    gender: 'male',
    createdOn,
    creator: { id: creatorId, name: MEMORIAL_PLACEHOLDER.name },
  }).shares;
}

/**
 * The challenge as a memorial khatma. The memorial wants a deceased person and reader names; the
 * placeholders are never read by the functions used here (parts, pages, progress).
 */
export function toMemorial(challenge: GroupKhatmaChallenge): MemorialKhatma {
  return {
    id: challenge.id,
    inviteCode: MEMORIAL_PLACEHOLDER.inviteCode,
    deceased: { name: MEMORIAL_PLACEHOLDER.name, gender: 'male' },
    createdOn: challenge.createdOn,
    createdBy: challenge.creatorId,
    readers: challenge.members.map((member) => ({
      id: member.userId,
      name: MEMORIAL_PLACEHOLDER.name,
    })),
    shares: challenge.shares,
    completedOn: challenge.completedOn,
  };
}

function withMemorial(
  challenge: GroupKhatmaChallenge,
  memorial: MemorialKhatma,
): GroupKhatmaChallenge {
  if (memorial.shares === challenge.shares && memorial.completedOn === challenge.completedOn) {
    return challenge;
  }
  return { ...challenge, shares: memorial.shares, completedOn: memorial.completedOn };
}

function firstHizbOf(juz: number): number {
  return (juz - 1) * MEMORIAL_CONFIG.hizbPerJuz + 1;
}

function assertOpenMemberOf(challenge: Challenge, userId: UserId, today: LocalDate): void {
  assertUserId(userId, 'person');
  assertDay(today, 'today');
  if (activeMemberOf(challenge, userId) === undefined) {
    throw new ChallengeRuleError('not-a-member', 'only a member takes part');
  }
  if (!isOpen(challenge, today)) {
    throw new ChallengeRuleError('challenge-over', 'nothing can be taken or given back now');
  }
}

/**
 * A member takes a whole juz, before or after the first day. A juz another member holds is
 * refused; taking a juz already mine changes nothing. A member may hold several juz.
 */
export function takeJuzPart(
  challenge: Challenge,
  userId: UserId,
  juz: number,
  today: LocalDate,
): Challenge {
  assertKhatma(challenge, 'Taking a juz');
  assertWhole(juz, 1, MEMORIAL_CONFIG.juzCount, 'A juz');
  assertOpenMemberOf(challenge, userId, today);
  try {
    return withMemorial(challenge, takeJuz(toMemorial(challenge), juz, userId));
  } catch (error) {
    if (error instanceof MemorialRefusalError && error.reason === 'part-taken') {
      throw new ChallengeRuleError('part-taken', 'another member holds this juz');
    }
    throw error;
  }
}

function sharesOfJuz(challenge: GroupKhatmaChallenge, juz: number): readonly HizbShare[] {
  const start = firstHizbOf(juz) - 1;
  return challenge.shares.slice(start, start + MEMORIAL_CONFIG.hizbPerJuz);
}

/** Frees the hizb of `hizbs` in the shares: nobody holds them, what was read stays read. */
function freeing(shares: readonly HizbShare[], hizbs: ReadonlySet<number>): readonly HizbShare[] {
  return shares.map((share) => (hizbs.has(share.hizb) ? { ...share, readerId: null } : share));
}

/**
 * A member gives back a juz they hold and have not read to its end. It becomes free: nothing
 * says who gave it back (the others see "free 9", never a name). What was read in it stays read,
 * so that the next reader goes on from there.
 */
export function releaseJuzPart(
  challenge: Challenge,
  userId: UserId,
  juz: number,
  today: LocalDate,
  ranges: HizbRanges,
): Challenge {
  assertKhatma(challenge, 'Giving back a juz');
  assertWhole(juz, 1, MEMORIAL_CONFIG.juzCount, 'A juz');
  assertOpenMemberOf(challenge, userId, today);
  const shares = sharesOfJuz(challenge, juz);
  if (!shares.every((share) => share.readerId === userId)) {
    throw new ChallengeRuleError('part-not-yours', 'only the one who holds a juz gives it back');
  }
  if (shares.every((share) => isShareDone(share, ranges))) {
    throw new ChallengeRuleError('part-already-read', 'a juz read to its end stays read');
  }
  return {
    ...challenge,
    shares: freeing(challenge.shares, new Set(shares.map((share) => share.hizb))),
  };
}

/**
 * Frees every juz the person holds and has not read to its end (they leave). A juz read to its
 * end stays theirs: it was read.
 */
export function releaseUnreadParts(
  challenge: GroupKhatmaChallenge,
  userId: UserId,
  ranges: HizbRanges,
): GroupKhatmaChallenge {
  const toFree = new Set<number>();
  for (let juz = 1; juz <= MEMORIAL_CONFIG.juzCount; juz += 1) {
    const shares = sharesOfJuz(challenge, juz);
    const isRead = shares.every((share) => isShareDone(share, ranges));
    if (isRead) continue;
    for (const share of shares) {
      if (share.readerId === userId) toFree.add(share.hizb);
    }
  }
  return toFree.size === 0
    ? challenge
    : { ...challenge, shares: freeing(challenge.shares, toFree) };
}

export interface ChallengePageRead {
  readonly readerId: UserId;
  readonly page: number;
  readonly date: LocalDate;
}

/**
 * A page read, counted in the member's parts once, in the days of the challenge. A page outside
 * the member's parts, or on a day outside the challenge, changes nothing: it still counts in the
 * reader's own garden, only not here. The last page of the 30th juz finishes the khatma.
 */
export function recordChallengePage(
  challenge: Challenge,
  { readerId, page, date }: ChallengePageRead,
  ranges: HizbRanges,
): Challenge {
  assertKhatma(challenge, 'Counting a page');
  assertUserId(readerId, 'reader');
  assertWhole(page, 1, PAGE_COUNT, 'A page');
  assertDay(date, 'reading day');
  if (activeMemberOf(challenge, readerId) === undefined) {
    throw new ChallengeRuleError('not-a-member', 'only a member reads for the challenge');
  }
  if (!isDayInWindow(challenge, date)) return challenge;
  return withMemorial(
    challenge,
    recordMemorialPage(toMemorial(challenge), { readerId, page, date }, ranges),
  );
}
