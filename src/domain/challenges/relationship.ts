import { isBlockedEitherWay, hasBlocked, type Bond, type UserId } from '@/domain/social';

import { ChallengeRuleError } from './errors';
import type { Invitee } from './types';
import { assertUserId } from './validation';

function isBetween(first: UserId, second: UserId, inviterId: UserId, inviteeId: UserId): boolean {
  return (
    (first === inviterId && second === inviteeId) || (first === inviteeId && second === inviterId)
  );
}

/** Throws unless every row of the bond is between these two people (a bond of others is a bug). */
function assertBondLinks(bond: Bond, inviterId: UserId, inviteeId: UserId): void {
  const friendship = bond.friendship;
  const rows: [UserId, UserId][] = bond.blocks.map((block) => [block.blockerId, block.blockedId]);
  if (friendship !== null) rows.push([friendship.requesterId, friendship.addresseeId]);
  if (!rows.every(([first, second]) => isBetween(first, second, inviterId, inviteeId))) {
    throw new RangeError('Invalid bond: it links two other people');
  }
}

/**
 * Throws unless `inviterId` may invite this person: an accepted friend, not blocked either way.
 * The rules of the friends decide: a challenge reaches accepted friends only (D101), not the
 * members of a group who are not friends.
 *
 * The blocked person is never told: they would get `person-unavailable`, the answer about an
 * account that does not exist. Whoever blocked is told, because they can undo it.
 */
export function assertCanInvite(inviterId: UserId, invitee: Invitee): void {
  assertUserId(invitee.userId, 'invited person');
  if (invitee.userId === inviterId) {
    throw new ChallengeRuleError('cannot-invite-yourself', 'a challenge is for others');
  }
  // `isBlockedEitherWay` also refuses a bond that is not well formed.
  const blocked = isBlockedEitherWay(invitee.bond);
  assertBondLinks(invitee.bond, inviterId, invitee.userId);
  if (blocked) {
    if (hasBlocked(invitee.bond, inviterId)) {
      throw new ChallengeRuleError('you-blocked-them', 'unblock this person first');
    }
    throw new ChallengeRuleError('person-unavailable', 'this person cannot be reached');
  }
  if (invitee.bond.friendship?.status !== 'accepted') {
    throw new ChallengeRuleError('not-a-friend', 'only accepted friends can be invited');
  }
}
