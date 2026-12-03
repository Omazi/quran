/**
 * Why a rule of the challenges said no. A screen turns the reason into a sentence. The words of
 * the friend rules (`you-blocked-them`, `person-unavailable`, `name-*`) are the same as theirs.
 */
export type ChallengeRefusal =
  // The name: the rule of the display names.
  | 'name-empty'
  | 'name-too-long'
  | 'name-forbidden-character'
  // Creating.
  | 'duration-too-short'
  | 'duration-too-long'
  | 'start-too-soon'
  | 'no-invitee'
  | 'too-many-people'
  | 'too-many-challenges-today'
  | 'too-many-active-challenges'
  // Who may be invited: accepted friends, not blocked.
  | 'cannot-invite-yourself'
  | 'not-a-friend'
  | 'you-blocked-them'
  | 'person-unavailable'
  // Inviting and answering.
  | 'not-the-creator'
  | 'challenge-started'
  | 'already-invited'
  | 'already-a-member'
  | 'already-left'
  | 'no-invitation'
  | 'invitation-answered'
  | 'invitation-expired'
  | 'challenge-full'
  // Taking part.
  | 'not-a-member'
  | 'challenge-over'
  | 'creator-must-stop'
  | 'part-taken'
  | 'part-not-yours'
  | 'part-already-read'
  // Continuing.
  | 'cannot-extend'
  | 'already-extended'
  | 'extension-too-long';

/**
 * A rule said no to something a person can do by using the app. It is a `RangeError`, like every
 * refused value in the domain, and it carries a `reason` the screen can read. A value only a bug
 * or damaged data can produce raises a plain `TypeError` or `RangeError` instead.
 */
export class ChallengeRuleError extends RangeError {
  readonly reason: ChallengeRefusal;

  /** `detail` goes to the logs: it never repeats a name or an identifier. */
  constructor(reason: ChallengeRefusal, detail: string) {
    super(`${reason}: ${detail}`);
    this.name = 'ChallengeRuleError';
    this.reason = reason;
  }
}
