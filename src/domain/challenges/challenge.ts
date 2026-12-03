import { SURAH_COUNT } from '@/domain/quran/types';
import {
  addDays,
  compareLocalDates,
  daysBetween,
  type LocalDate,
} from '@/domain/shared/local-date';
import { SocialRuleError, parseDisplayName, type UserId } from '@/domain/social';

import { CHALLENGE_RULES } from './config';
import { ChallengeRuleError, type ChallengeRefusal } from './errors';
import { emptyShares } from './khatma-parts';
import { isInvitationExpired } from './limits';
import { assertCanInvite } from './relationship';
import type {
  Challenge,
  ChallengeKind,
  CreatorLoad,
  Invitation,
  InvitationPreview,
  Invitee,
  NewChallenge,
} from './types';
import { assertCount, assertDay, assertUserId, assertWhole } from './validation';

const NAME_REASONS: readonly ChallengeRefusal[] = [
  'name-empty',
  'name-too-long',
  'name-forbidden-character',
];

/** The name as it is kept: the rule of the display names, with the reasons of this module. */
function parseChallengeName(raw: string): string {
  try {
    return parseDisplayName(raw);
  } catch (error) {
    if (error instanceof SocialRuleError) {
      const reason = NAME_REASONS.find((candidate) => candidate === error.reason);
      if (reason !== undefined) throw new ChallengeRuleError(reason, error.message);
    }
    throw error;
  }
}

function assertLoad(load: CreatorLoad): void {
  assertCount(load.activeChallenges, 'The challenges of the creator');
  assertCount(load.createdToday, 'The challenges created today');
}

function assertKind(kind: ChallengeKind): void {
  if (kind !== 'group-khatma' && kind !== 'evening-surah') {
    throw new RangeError(`Unknown kind of challenge: ${String(kind)}`);
  }
}

function newInvitation(inviteeId: UserId, invitedBy: UserId, today: LocalDate): Invitation {
  return { inviteeId, invitedBy, invitedOn: today, answer: null, answeredOn: null };
}

/**
 * A new challenge: its creator is its first member, the friends invited wait for their answer.
 * The challenge starts on `startsOn` with those who accepted (2 at least, else it does not take
 * place). Nothing is changed for the invited until they answer.
 */
export function createChallenge(input: NewChallenge): Challenge {
  assertUserId(input.id, 'challenge id');
  assertUserId(input.creatorId, 'creator');
  assertDay(input.today, 'today');
  assertDay(input.startsOn, 'start day');
  assertKind(input.kind);
  assertLoad(input.load);
  const name = parseChallengeName(input.name);
  const rules = CHALLENGE_RULES.kinds[input.kind];
  assertWhole(input.durationDays, 1, Number.MAX_SAFE_INTEGER, 'The days of a challenge');
  if (input.durationDays < rules.minDurationDays) {
    throw new ChallengeRuleError(
      'duration-too-short',
      `a ${input.kind} lasts ${rules.minDurationDays} days at least`,
    );
  }
  if (input.durationDays > rules.maxDurationDays) {
    throw new ChallengeRuleError(
      'duration-too-long',
      `a ${input.kind} lasts ${rules.maxDurationDays} days at most`,
    );
  }
  if (daysBetween(input.today, input.startsOn) < CHALLENGE_RULES.minDaysBeforeStart) {
    throw new ChallengeRuleError('start-too-soon', 'the invited need a day before the start');
  }
  if (input.invitees.length === 0) {
    throw new ChallengeRuleError('no-invitee', 'a challenge is for at least two people');
  }
  const ids = input.invitees.map((invitee) => invitee.userId);
  if (new Set(ids).size !== ids.length) {
    throw new RangeError('Invalid invitees: the same person twice');
  }
  for (const invitee of input.invitees) assertCanInvite(input.creatorId, invitee);
  if (input.invitees.length + 1 > rules.maxParticipants) {
    throw new ChallengeRuleError('too-many-people', `at most ${rules.maxParticipants} people`);
  }
  if (input.load.createdToday >= CHALLENGE_RULES.maxChallengesCreatedPerDay) {
    throw new ChallengeRuleError('too-many-challenges-today', 'come back tomorrow');
  }
  if (input.load.activeChallenges >= CHALLENGE_RULES.maxActiveChallenges) {
    throw new ChallengeRuleError('too-many-active-challenges', 'finish one before another');
  }

  const base = {
    id: input.id,
    name,
    creatorId: input.creatorId,
    createdOn: input.today,
    startsOn: input.startsOn,
    durationDays: input.durationDays,
    endsOn: addDays(input.startsOn, input.durationDays - 1),
    extendedOn: null,
    stoppedOn: null,
    members: [{ userId: input.creatorId, joinedOn: input.today, leftOn: null }],
    invitations: ids.map((id) => newInvitation(id, input.creatorId, input.today)),
  };
  if (input.kind === 'group-khatma') {
    return {
      ...base,
      kind: 'group-khatma',
      shares: emptyShares(input.creatorId, input.today),
      completedOn: null,
    };
  }
  assertWhole(input.surah, 1, SURAH_COUNT, 'A surah');
  return { ...base, kind: 'evening-surah', surah: input.surah, eveningReads: [] };
}

/** People who count against the size: the members in, and the invitations that may still be taken. */
function seatsTaken(challenge: Challenge, today: LocalDate, exceptInvitee: UserId): number {
  const waiting = challenge.invitations.filter(
    (invitation) =>
      invitation.inviteeId !== exceptInvitee &&
      invitation.answer !== 'accepted' &&
      !isInvitationExpired(invitation, challenge, today),
  );
  // A refusal counts like silence: the creator cannot tell them apart, so neither do the seats.
  return challenge.members.filter((member) => member.leftOn === null).length + waiting.length;
}

/**
 * The creator invites one more friend, before the first day. The same person can be invited
 * again 7 days after the invitation, whether they declined or said nothing: until then the
 * answer is "already invited", which tells the creator nothing about a refusal.
 */
export function inviteToChallenge(
  challenge: Challenge,
  inviterId: UserId,
  invitee: Invitee,
  today: LocalDate,
): Challenge {
  assertUserId(inviterId, 'inviter');
  assertDay(today, 'today');
  if (inviterId !== challenge.creatorId) {
    throw new ChallengeRuleError('not-the-creator', 'only the creator invites');
  }
  if (challenge.stoppedOn !== null) {
    throw new ChallengeRuleError('challenge-over', 'this challenge was stopped');
  }
  if (compareLocalDates(today, challenge.startsOn) >= 0) {
    throw new ChallengeRuleError('challenge-started', 'it starts with those who accepted');
  }
  assertCanInvite(inviterId, invitee);
  const known = challenge.members.find((member) => member.userId === invitee.userId);
  if (known !== undefined) {
    throw known.leftOn === null
      ? new ChallengeRuleError('already-a-member', 'this person is in already')
      : new ChallengeRuleError('already-left', 'this person left this challenge');
  }
  const previous = challenge.invitations.find(
    (invitation) => invitation.inviteeId === invitee.userId,
  );
  if (previous !== undefined && !isInvitationExpired(previous, challenge, today)) {
    throw new ChallengeRuleError('already-invited', 'wait for the invitation to lapse');
  }
  const maxPeople = CHALLENGE_RULES.kinds[challenge.kind].maxParticipants;
  if (seatsTaken(challenge, today, invitee.userId) + 1 > maxPeople) {
    throw new ChallengeRuleError('too-many-people', `at most ${maxPeople} people`);
  }
  const fresh = newInvitation(invitee.userId, inviterId, today);
  return {
    ...challenge,
    invitations: [
      ...challenge.invitations.filter((invitation) => invitation.inviteeId !== invitee.userId),
      fresh,
    ],
  };
}

/** The invitation a person may still answer, or the reason they may not. */
function answerableInvitation(challenge: Challenge, userId: UserId, today: LocalDate): Invitation {
  assertUserId(userId, 'person');
  assertDay(today, 'today');
  const invitation = challenge.invitations.find((candidate) => candidate.inviteeId === userId);
  if (invitation === undefined) {
    throw new ChallengeRuleError('no-invitation', 'this person was not invited');
  }
  if (invitation.answer !== null) {
    throw new ChallengeRuleError('invitation-answered', 'an invitation is answered once');
  }
  if (challenge.stoppedOn !== null) {
    throw new ChallengeRuleError('challenge-over', 'this challenge was stopped');
  }
  if (isInvitationExpired(invitation, challenge, today)) {
    throw new ChallengeRuleError('invitation-expired', 'the invitation is forgotten');
  }
  return invitation;
}

function answered(
  challenge: Challenge,
  invitation: Invitation,
  answer: 'accepted' | 'declined',
  today: LocalDate,
): readonly Invitation[] {
  return challenge.invitations.map((candidate) =>
    candidate === invitation ? { ...candidate, answer, answeredOn: today } : candidate,
  );
}

/**
 * The invited person accepts: they join, after those who joined before them. `activeChallenges`
 * is how many challenges, planned or running, they are in already (3 at most).
 */
export function acceptInvitation(
  challenge: Challenge,
  userId: UserId,
  today: LocalDate,
  activeChallenges: number,
): Challenge {
  assertCount(activeChallenges, 'The challenges of the person');
  const invitation = answerableInvitation(challenge, userId, today);
  if (activeChallenges >= CHALLENGE_RULES.maxActiveChallenges) {
    throw new ChallengeRuleError('too-many-active-challenges', 'finish one before another');
  }
  const inNow = challenge.members.filter((member) => member.leftOn === null).length;
  if (inNow >= CHALLENGE_RULES.kinds[challenge.kind].maxParticipants) {
    throw new ChallengeRuleError('challenge-full', 'there is no seat left');
  }
  return {
    ...challenge,
    members: [...challenge.members, { userId, joinedOn: today, leftOn: null }],
    invitations: answered(challenge, invitation, 'accepted', today),
  };
}

/**
 * The invited person declines, in silence: the creator is not told, and sees the invitation as
 * waiting until it lapses. (The screen offers "Annuler" for six seconds by sending the refusal
 * after them: there is no undo here.)
 */
export function declineInvitation(
  challenge: Challenge,
  userId: UserId,
  today: LocalDate,
): Challenge {
  const invitation = answerableInvitation(challenge, userId, today);
  return { ...challenge, invitations: answered(challenge, invitation, 'declined', today) };
}

/** What the invited person reads before answering: who invites, what, when, with whom. */
export function invitationPreviewFor(
  challenge: Challenge,
  userId: UserId,
  today: LocalDate,
  hiddenIds: ReadonlySet<UserId> = new Set(),
): InvitationPreview {
  answerableInvitation(challenge, userId, today);
  return {
    challengeId: challenge.id,
    kind: challenge.kind,
    name: challenge.name,
    creatorId: challenge.creatorId,
    startsOn: challenge.startsOn,
    endsOn: challenge.endsOn,
    durationDays: challenge.durationDays,
    withIds: challenge.members
      .filter((member) => member.leftOn === null && !hiddenIds.has(member.userId))
      .map((member) => member.userId),
  };
}
