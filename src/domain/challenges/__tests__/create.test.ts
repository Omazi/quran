import { addDays } from '@/domain/shared/local-date';

import {
  CHALLENGE_RULES,
  canCreateChallengeToday,
  createChallenge,
  phaseOf,
  type NewChallenge,
} from '../index';
import {
  IMPOSSIBLE_DAY,
  KHADIJA,
  MUSTAPHA,
  NOTHING_YET,
  NOT_TEXT,
  OMAR,
  SARAH,
  START,
  STRANGER,
  TODAY,
  blockedBond,
  expectRefusal,
  friend,
  friendsBond,
  newEveningSurah,
  newKhatma,
  pendingBond,
} from '../test-support/challenge-test-kit';

describe('creating a challenge', () => {
  it('keeps the numbers of the recommendation in one place (owner, 3 December 2026)', () => {
    expect(CHALLENGE_RULES).toMatchObject({
      minParticipants: 2,
      maxActiveChallenges: 3,
      maxChallengesCreatedPerDay: 5,
      maxPendingIncoming: 10,
      invitationLifetimeDays: 7,
      maxExtensionDays: 10,
      heavyPagesPerPersonPerDay: 20,
    });
    expect(CHALLENGE_RULES.kinds['group-khatma']).toEqual({
      minDurationDays: 7,
      maxDurationDays: 40,
      maxParticipants: 30,
    });
    expect(CHALLENGE_RULES.kinds['evening-surah']).toEqual({
      minDurationDays: 7,
      maxDurationDays: 40,
      maxParticipants: 10,
    });
  });

  it('makes a group khatma: the creator is its first member, the 30 juz are free, the invited wait', () => {
    const challenge = createChallenge(newKhatma());
    expect(challenge.kind).toBe('group-khatma');
    expect(challenge.members.map((member) => member.userId)).toEqual([OMAR]);
    expect(challenge.invitations.map((invitation) => invitation.inviteeId)).toEqual([
      SARAH,
      MUSTAPHA,
    ]);
    expect(challenge.invitations.every((invitation) => invitation.answer === null)).toBe(true);
    if (challenge.kind !== 'group-khatma') throw new Error('expected a khatma');
    expect(challenge.shares).toHaveLength(60);
    expect(challenge.shares.every((share) => share.readerId === null)).toBe(true);
    expect(challenge.completedOn).toBeNull();
  });

  it('counts the duration with both days: 30 days from the 5th end on the 3rd of the next month', () => {
    const challenge = createChallenge(newKhatma({ durationDays: 30 }));
    expect(challenge.startsOn).toBe('2026-12-05');
    expect(challenge.endsOn).toBe('2027-01-03');
  });

  it('makes an evening surah of a surah of the mushaf', () => {
    const challenge = createChallenge(newEveningSurah());
    expect(challenge.kind).toBe('evening-surah');
    if (challenge.kind !== 'evening-surah') throw new Error('expected a surah');
    expect(challenge.surah).toBe(67);
    expect(challenge.eveningReads).toEqual([]);
  });

  it('is planned until its first day', () => {
    const challenge = createChallenge(newKhatma());
    expect(phaseOf(challenge, TODAY)).toBe('planned');
  });

  describe('duration', () => {
    it('refuses a khatma shorter than 7 days (the minimum of a khatma)', () => {
      expectRefusal(() => createChallenge(newKhatma({ durationDays: 6 })), 'duration-too-short');
    });

    it('accepts a khatma of exactly 7 days', () => {
      expect(createChallenge(newKhatma({ durationDays: 7 })).endsOn).toBe('2026-12-11');
    });

    it('refuses an evening surah shorter than 7 days', () => {
      expectRefusal(
        () => createChallenge(newEveningSurah({ durationDays: 6 })),
        'duration-too-short',
      );
    });

    it('refuses more than 40 days, accepts 40', () => {
      expectRefusal(() => createChallenge(newKhatma({ durationDays: 41 })), 'duration-too-long');
      expect(createChallenge(newKhatma({ durationDays: 40 })).durationDays).toBe(40);
    });

    it.each([0, -7, 7.5, Number.NaN])('refuses %p days as a wrong value', (durationDays) => {
      expect(() => createChallenge(newKhatma({ durationDays }))).toThrow(RangeError);
    });
  });

  describe('start', () => {
    it('refuses a start today or in the past: the invited need at least one day', () => {
      expectRefusal(() => createChallenge(newKhatma({ startsOn: TODAY })), 'start-too-soon');
      expectRefusal(
        () => createChallenge(newKhatma({ startsOn: addDays(TODAY, -3) })),
        'start-too-soon',
      );
    });

    it('accepts a start tomorrow', () => {
      expect(createChallenge(newKhatma({ startsOn: START })).startsOn).toBe(START);
    });

    it('refuses an impossible date', () => {
      expect(() => createChallenge(newKhatma({ startsOn: IMPOSSIBLE_DAY }))).toThrow(RangeError);
      expect(() => createChallenge(newKhatma({ today: IMPOSSIBLE_DAY }))).toThrow(RangeError);
    });
  });

  describe('name', () => {
    it('keeps the rule of the names of the app: 1 to 30 characters, spaces removed at the ends', () => {
      expect(createChallenge(newKhatma({ name: '  Khatma  ' })).name).toBe('Khatma');
    });

    it('refuses an empty name, a name of 31 characters, a name with a line break', () => {
      expectRefusal(() => createChallenge(newKhatma({ name: '   ' })), 'name-empty');
      expectRefusal(() => createChallenge(newKhatma({ name: 'a'.repeat(31) })), 'name-too-long');
      expectRefusal(() => createChallenge(newKhatma({ name: 'a\nb' })), 'name-forbidden-character');
    });

    it('accepts a name of exactly 30 characters', () => {
      expect(createChallenge(newKhatma({ name: 'a'.repeat(30) })).name).toHaveLength(30);
    });

    it('refuses a name that is not text', () => {
      expect(() => createChallenge(newKhatma({ name: NOT_TEXT }))).toThrow(TypeError);
    });
  });

  describe('who is invited: accepted friends only', () => {
    it('refuses someone who is not a friend, even with a pending request', () => {
      expectRefusal(
        () =>
          createChallenge(
            newKhatma({ invitees: [{ userId: STRANGER, bond: { friendship: null, blocks: [] } }] }),
          ),
        'not-a-friend',
      );
      expectRefusal(
        () =>
          createChallenge(
            newKhatma({ invitees: [{ userId: SARAH, bond: pendingBond(OMAR, SARAH) }] }),
          ),
        'not-a-friend',
      );
    });

    it('refuses a bond that links two other people', () => {
      expect(() =>
        createChallenge(
          newKhatma({ invitees: [{ userId: SARAH, bond: friendsBond(OMAR, MUSTAPHA) }] }),
        ),
      ).toThrow(RangeError);
    });

    it('does not let the blocked person know: person-unavailable; the blocker is told', () => {
      expectRefusal(
        () =>
          createChallenge(
            newKhatma({ invitees: [{ userId: SARAH, bond: blockedBond(SARAH, OMAR) }] }),
          ),
        'person-unavailable',
      );
      expectRefusal(
        () =>
          createChallenge(
            newKhatma({ invitees: [{ userId: SARAH, bond: blockedBond(OMAR, SARAH) }] }),
          ),
        'you-blocked-them',
      );
    });

    it('refuses to invite yourself', () => {
      expectRefusal(
        () => createChallenge(newKhatma({ invitees: [friend(OMAR)] })),
        'cannot-invite-yourself',
      );
    });

    it('needs at least one person: "Choisis au moins un proche"', () => {
      expectRefusal(() => createChallenge(newKhatma({ invitees: [] })), 'no-invitee');
    });

    it('refuses the same person twice (a damaged list, not a choice)', () => {
      expect(() =>
        createChallenge(newKhatma({ invitees: [friend(SARAH), friend(SARAH)] })),
      ).toThrow(RangeError);
    });
  });

  describe('size', () => {
    function friendsNamed(count: number) {
      return Array.from({ length: count }, (_, index) => friend(`user-${index}`));
    }

    it('allows an evening surah up to 10 people with its creator', () => {
      expect(
        createChallenge(newEveningSurah({ invitees: friendsNamed(9) })).invitations,
      ).toHaveLength(9);
      expectRefusal(
        () => createChallenge(newEveningSurah({ invitees: friendsNamed(10) })),
        'too-many-people',
      );
    });

    it('allows a group khatma up to 30 people with its creator (one juz each)', () => {
      expect(createChallenge(newKhatma({ invitees: friendsNamed(29) })).invitations).toHaveLength(
        29,
      );
      expectRefusal(
        () => createChallenge(newKhatma({ invitees: friendsNamed(30) })),
        'too-many-people',
      );
    });
  });

  describe('surah', () => {
    it.each([0, 115, 1.5, Number.NaN])('refuses the surah %p', (surah) => {
      expect(() => createChallenge(newEveningSurah({ surah } as Partial<NewChallenge>))).toThrow(
        RangeError,
      );
    });

    it('accepts the first and the last surah', () => {
      expect(createChallenge(newEveningSurah({ surah: 1 } as Partial<NewChallenge>)).kind).toBe(
        'evening-surah',
      );
      expect(createChallenge(newEveningSurah({ surah: 114 } as Partial<NewChallenge>)).kind).toBe(
        'evening-surah',
      );
    });
  });

  describe('limits against abuse', () => {
    it('allows 3 challenges at the same time, refuses the 4th', () => {
      expect(
        createChallenge(newKhatma({ load: { activeChallenges: 2, createdToday: 0 } })).id,
      ).toBe('challenge-1');
      expectRefusal(
        () => createChallenge(newKhatma({ load: { activeChallenges: 3, createdToday: 0 } })),
        'too-many-active-challenges',
      );
    });

    it('allows 5 challenges created in a day, refuses the 6th', () => {
      expect(canCreateChallengeToday(4)).toBe(true);
      expect(canCreateChallengeToday(5)).toBe(false);
      expect(canCreateChallengeToday(0)).toBe(true);
      expectRefusal(
        () => createChallenge(newKhatma({ load: { activeChallenges: 0, createdToday: 5 } })),
        'too-many-challenges-today',
      );
    });

    it.each([-1, 1.5, Number.NaN])('refuses the count %p', (count) => {
      expect(() => canCreateChallengeToday(count)).toThrow(RangeError);
      expect(() =>
        createChallenge(newKhatma({ load: { activeChallenges: count, createdToday: 0 } })),
      ).toThrow(RangeError);
    });
  });

  it('refuses a damaged identifier', () => {
    expect(() => createChallenge(newKhatma({ id: '' }))).toThrow(RangeError);
    expect(() => createChallenge(newKhatma({ creatorId: 'two words' }))).toThrow(RangeError);
    expect(() => createChallenge(newKhatma({ creatorId: NOT_TEXT }))).toThrow(TypeError);
  });

  it('knows nobody beyond the people it was given', () => {
    const challenge = createChallenge(
      newKhatma({ invitees: [friend(KHADIJA)], load: NOTHING_YET }),
    );
    expect(challenge.invitations.map((invitation) => invitation.inviteeId)).toEqual([KHADIJA]);
  });
});
