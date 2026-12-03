import type { ChallengeKind } from './types';

/** What a kind of challenge allows. Durations count the first and the last day. */
export interface KindRules {
  readonly minDurationDays: number;
  readonly maxDurationDays: number;
  /** People in the challenge, its creator included. */
  readonly maxParticipants: number;
}

/**
 * The numbers of the challenges between friends (recommendation of 2 December 2026, section 4;
 * answers of the owner of 3 December 2026, D101). The server keeps the same numbers in its own
 * checks, like the rules of the friend requests (`REQUEST_RULES`): changing one here means
 * changing it there.
 */
export const CHALLENGE_RULES = Object.freeze({
  /** A challenge needs its creator and one friend at least, on its first day. */
  minParticipants: 2,
  /** Challenges planned or running at the same time, per person. */
  maxActiveChallenges: 3,
  /** Challenges one account may create in a day. */
  maxChallengesCreatedPerDay: 5,
  /** Invitations waiting for one person; beyond, the new ones wait without a sound. */
  maxPendingIncoming: 10,
  /**
   * Days an invitation lives, and days to wait before inviting the same person to the same
   * challenge again. One number for both on purpose: an invitation nobody answered and one that
   * was declined then free the creator on the same day, so that the creator cannot tell a refusal.
   */
  invitationLifetimeDays: 7,
  /** The first day is at least this many days after the day of creation. */
  minDaysBeforeStart: 1,
  /** A challenge not kept can go on once, for 10 days at most. */
  maxExtensionDays: 10,
  /** Pages a day and per person from which the rhythm is said to be heavy: a warning only. */
  heavyPagesPerPersonPerDay: 20,
  kinds: Object.freeze({
    // A khatma is 7 days at least: a shorter one would not be a calm reading (question 4).
    'group-khatma': Object.freeze({ minDurationDays: 7, maxDurationDays: 40, maxParticipants: 30 }),
    'evening-surah': Object.freeze({
      minDurationDays: 7,
      maxDurationDays: 40,
      maxParticipants: 10,
    }),
  } satisfies Record<ChallengeKind, KindRules>),
});

/**
 * Identifiers are those of the social module: 1 to 64 visible ASCII characters. The module
 * does not export its guard, so the same shape is spelled out here.
 */
export const MAX_ID_LENGTH = 64;
export const ID_PATTERN = /^[!-~]+$/;

/**
 * The memorial khatma wants the name of a deceased person, an invitation code and names of
 * readers, which a challenge has not (the screens read names from the profiles). These
 * placeholders go in; nothing in the shares or the progress reads them.
 */
export const MEMORIAL_PLACEHOLDER = Object.freeze({
  name: '-',
  inviteCode: 'AAAAAA',
});
