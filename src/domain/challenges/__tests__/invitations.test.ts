import { addDays } from '@/domain/shared/local-date';

import {
  CHALLENGE_RULES,
  acceptInvitation,
  countActiveChallenges,
  countPendingInvitations,
  createChallenge,
  declineInvitation,
  incomingInvitationDelivery,
  invitationSeenByCreator,
  inviteToChallenge,
  isInvitationExpired,
  phaseOf,
  type Challenge,
} from '../index';
import {
  KHADIJA,
  MUSTAPHA,
  OMAR,
  SARAH,
  START,
  STRANGER,
  TODAY,
  acceptedKhatma,
  blockedBond,
  expectRefusal,
  friend,
  friendsBond,
  newEveningSurah,
  newKhatma,
} from '../test-support/challenge-test-kit';

const created = (): Challenge => createChallenge(newKhatma());

describe('inviting someone more', () => {
  it('lets the creator invite another friend before the start', () => {
    const challenge = inviteToChallenge(created(), OMAR, friend(KHADIJA), TODAY);
    expect(challenge.invitations.map((invitation) => invitation.inviteeId)).toEqual([
      SARAH,
      MUSTAPHA,
      KHADIJA,
    ]);
  });

  it('refuses anyone but the creator', () => {
    expectRefusal(
      () =>
        inviteToChallenge(
          created(),
          SARAH,
          { userId: KHADIJA, bond: friendsBond(SARAH, KHADIJA) },
          TODAY,
        ),
      'not-the-creator',
    );
  });

  it('refuses a person who is not an accepted friend, or who is blocked', () => {
    expectRefusal(
      () =>
        inviteToChallenge(
          created(),
          OMAR,
          { userId: STRANGER, bond: { friendship: null, blocks: [] } },
          TODAY,
        ),
      'not-a-friend',
    );
    expectRefusal(
      () =>
        inviteToChallenge(
          created(),
          OMAR,
          { userId: KHADIJA, bond: blockedBond(KHADIJA, OMAR) },
          TODAY,
        ),
      'person-unavailable',
    );
  });

  it('refuses once the challenge has started: it starts with those who accepted', () => {
    expectRefusal(
      () => inviteToChallenge(created(), OMAR, friend(KHADIJA), START),
      'challenge-started',
    );
  });

  it('refuses someone who is already a member', () => {
    expectRefusal(
      () => inviteToChallenge(acceptedKhatma(), OMAR, friend(SARAH), TODAY),
      'already-a-member',
    );
  });

  it('refuses the person already invited and waiting', () => {
    expectRefusal(
      () => inviteToChallenge(created(), OMAR, friend(SARAH), TODAY),
      'already-invited',
    );
  });

  it('counts the members and the invitations still waiting against the size', () => {
    const full = createChallenge(
      newEveningSurah({
        invitees: Array.from({ length: 9 }, (_, index) => friend(`user-${index}`)),
      }),
    );
    expectRefusal(() => inviteToChallenge(full, OMAR, friend(KHADIJA), TODAY), 'too-many-people');
  });

  describe('inviting again after 7 days (the same person, the same challenge)', () => {
    const SEVEN_DAYS_LATER = addDays(TODAY, 7);
    const SIX_DAYS_LATER = addDays(TODAY, 6);
    const longAhead = (): Challenge =>
      createChallenge(newKhatma({ startsOn: addDays(TODAY, 30), durationDays: 30 }));

    it('waits 6 days, then allows the 7th', () => {
      const declined = declineInvitation(longAhead(), SARAH, TODAY);
      expectRefusal(
        () => inviteToChallenge(declined, OMAR, friend(SARAH), SIX_DAYS_LATER),
        'already-invited',
      );
      const again = inviteToChallenge(declined, OMAR, friend(SARAH), SEVEN_DAYS_LATER);
      const invitation = again.invitations.find((candidate) => candidate.inviteeId === SARAH);
      expect(invitation).toMatchObject({ invitedOn: SEVEN_DAYS_LATER, answer: null });
      expect(again.invitations.filter((candidate) => candidate.inviteeId === SARAH)).toHaveLength(
        1,
      );
    });

    it('is the same wait whether the person declined or said nothing: the creator learns nothing', () => {
      const silent = longAhead();
      const declined = declineInvitation(longAhead(), SARAH, addDays(TODAY, 1));
      for (const waited of [1, 3, 6]) {
        const day = addDays(TODAY, waited);
        expectRefusal(() => inviteToChallenge(silent, OMAR, friend(SARAH), day), 'already-invited');
        expectRefusal(
          () => inviteToChallenge(declined, OMAR, friend(SARAH), day),
          'already-invited',
        );
      }
      expect(() => inviteToChallenge(silent, OMAR, friend(SARAH), SEVEN_DAYS_LATER)).not.toThrow();
      expect(() =>
        inviteToChallenge(declined, OMAR, friend(SARAH), SEVEN_DAYS_LATER),
      ).not.toThrow();
    });
  });
});

describe('accepting', () => {
  it('makes the person a member, after the creator, in the order they accepted', () => {
    const afterMustapha = acceptInvitation(created(), MUSTAPHA, TODAY, 0);
    const afterSarah = acceptInvitation(afterMustapha, SARAH, TODAY, 0);
    expect(afterSarah.members.map((member) => member.userId)).toEqual([OMAR, MUSTAPHA, SARAH]);
    expect(afterSarah.members[1]).toMatchObject({ joinedOn: TODAY, leftOn: null });
  });

  it('refuses someone who was not invited', () => {
    expectRefusal(() => acceptInvitation(created(), STRANGER, TODAY, 0), 'no-invitation');
  });

  it('refuses to answer twice', () => {
    const accepted = acceptInvitation(created(), SARAH, TODAY, 0);
    expectRefusal(() => acceptInvitation(accepted, SARAH, TODAY, 0), 'invitation-answered');
    const declined = declineInvitation(created(), SARAH, TODAY);
    expectRefusal(() => acceptInvitation(declined, SARAH, TODAY, 0), 'invitation-answered');
  });

  it('refuses an invitation the challenge has erased by starting', () => {
    expectRefusal(() => acceptInvitation(created(), SARAH, START, 0), 'invitation-expired');
  });

  it('refuses an invitation older than 7 days, accepts it on the 6th day', () => {
    const farStart = createChallenge(newKhatma({ startsOn: addDays(TODAY, 30) }));
    expect(() => acceptInvitation(farStart, SARAH, addDays(TODAY, 6), 0)).not.toThrow();
    expectRefusal(
      () => acceptInvitation(farStart, SARAH, addDays(TODAY, 7), 0),
      'invitation-expired',
    );
  });

  it('allows 3 challenges at the same time: refuses the 4th', () => {
    expect(() => acceptInvitation(created(), SARAH, TODAY, 2)).not.toThrow();
    expectRefusal(() => acceptInvitation(created(), SARAH, TODAY, 3), 'too-many-active-challenges');
  });

  it('refuses when the challenge is full', () => {
    // An evening surah holds 10 people: 9 invited, the 10th place is taken by a later creator invitation.
    const people = Array.from({ length: 9 }, (_, index) => `user-${index}`);
    const full = people.reduce(
      (challenge, userId) => acceptInvitation(challenge, userId, TODAY, 0),
      createChallenge(newEveningSurah({ invitees: people.map((userId) => friend(userId)) })),
    );
    expect(full.members).toHaveLength(10);
    const tooMany: Challenge = {
      ...full,
      invitations: [
        ...full.invitations,
        { inviteeId: KHADIJA, invitedBy: OMAR, invitedOn: TODAY, answer: null, answeredOn: null },
      ],
    };
    expectRefusal(() => acceptInvitation(tooMany, KHADIJA, TODAY, 0), 'challenge-full');
  });

  it('refuses a damaged count', () => {
    expect(() => acceptInvitation(created(), SARAH, TODAY, -1)).toThrow(RangeError);
  });
});

describe('declining: in silence', () => {
  it('keeps the person out of the members', () => {
    const declined = declineInvitation(created(), SARAH, TODAY);
    expect(declined.members.map((member) => member.userId)).toEqual([OMAR]);
  });

  it('tells the creator nothing: the invitation reads "waiting", as if unanswered', () => {
    const declined = declineInvitation(created(), SARAH, TODAY);
    const silent = created();
    const seen = (challenge: Challenge) =>
      challenge.invitations.map((invitation) =>
        invitationSeenByCreator(invitation, challenge, TODAY),
      );
    expect(seen(declined)).toEqual(seen(silent));
    expect(seen(declined)).toEqual(['waiting', 'waiting']);
  });

  it('shows "joined" for the accepted and "lapsed" once the invitation is forgotten', () => {
    const accepted = acceptInvitation(created(), SARAH, TODAY, 0);
    const [sarah, mustapha] = accepted.invitations;
    expect(invitationSeenByCreator(sarah!, accepted, TODAY)).toBe('joined');
    expect(invitationSeenByCreator(mustapha!, accepted, START)).toBe('lapsed');
  });

  it('refuses someone not invited, or who answered already', () => {
    expectRefusal(() => declineInvitation(created(), STRANGER, TODAY), 'no-invitation');
    const declined = declineInvitation(created(), SARAH, TODAY);
    expectRefusal(() => declineInvitation(declined, SARAH, TODAY), 'invitation-answered');
  });

  it('leaves no sign in what the creator can read, but the answer for the server', () => {
    const declined = declineInvitation(created(), SARAH, TODAY);
    const invitation = declined.invitations.find((candidate) => candidate.inviteeId === SARAH);
    expect(invitation).toMatchObject({ answer: 'declined', answeredOn: TODAY });
  });
});

describe('an invitation that nobody answered', () => {
  it('is forgotten at the start of the challenge', () => {
    const challenge = created();
    const [invitation] = challenge.invitations;
    expect(isInvitationExpired(invitation!, challenge, TODAY)).toBe(false);
    expect(isInvitationExpired(invitation!, challenge, START)).toBe(true);
  });

  it('is forgotten after 7 days when the start is further', () => {
    const challenge = createChallenge(newKhatma({ startsOn: addDays(TODAY, 30) }));
    const [invitation] = challenge.invitations;
    expect(isInvitationExpired(invitation!, challenge, addDays(TODAY, 6))).toBe(false);
    expect(
      isInvitationExpired(
        invitation!,
        challenge,
        addDays(TODAY, CHALLENGE_RULES.invitationLifetimeDays),
      ),
    ).toBe(true);
  });
});

describe('what reaches the invited person', () => {
  it('notifies up to 10 invitations waiting, then they wait without a sound', () => {
    expect(incomingInvitationDelivery(0, false)).toBe('notify');
    expect(incomingInvitationDelivery(9, false)).toBe('notify');
    expect(incomingInvitationDelivery(10, false)).toBe('silent');
  });

  it('is silent while the requests are paused: one switch for both', () => {
    expect(incomingInvitationDelivery(0, true)).toBe('silent');
  });

  it('refuses a damaged count', () => {
    expect(() => incomingInvitationDelivery(-1, false)).toThrow(RangeError);
  });

  it('counts the invitations waiting for a person, not the ones answered or forgotten', () => {
    const pending = created();
    const answered = acceptInvitation(created(), SARAH, TODAY, 0);
    expect(countPendingInvitations([pending, answered], SARAH, TODAY)).toBe(1);
    expect(countPendingInvitations([pending, answered], MUSTAPHA, TODAY)).toBe(2);
    expect(countPendingInvitations([pending, answered], MUSTAPHA, START)).toBe(0);
  });
});

describe('counting the challenges of a person', () => {
  it('counts those planned or running where they are a member, not the finished, not the ones where they left', () => {
    const planned = acceptedKhatma();
    const running = acceptedKhatma();
    expect(countActiveChallenges([planned, running], SARAH, TODAY)).toBe(2);
    const stopped: Challenge = { ...planned, stoppedOn: TODAY };
    expect(countActiveChallenges([stopped, running], SARAH, TODAY)).toBe(1);
    const left: Challenge = {
      ...running,
      members: running.members.map((member) =>
        member.userId === SARAH ? { ...member, leftOn: TODAY } : member,
      ),
    };
    expect(countActiveChallenges([left], SARAH, TODAY)).toBe(0);
    expect(phaseOf(planned, TODAY)).toBe('planned');
  });

  it('does not count an invitation not accepted yet', () => {
    expect(countActiveChallenges([created()], SARAH, TODAY)).toBe(0);
  });
});
