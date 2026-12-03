import type { HizbShare, MyPart, PartStatus } from '@/domain/memorial';
import type { LocalDate } from '@/domain/shared/local-date';
import type { Bond, UserId } from '@/domain/social';

/**
 * The two kinds of challenge of the first version (question 3 of the owner, 3 December 2026): a
 * khatma shared by friends, and a surah read every evening. Two others are drawn and not built.
 */
export type ChallengeKind = 'group-khatma' | 'evening-surah';

/**
 * Where a challenge stands on a given day. There is no "failed": a challenge whose term passed
 * with work left is `not-kept`, and says what was read.
 *
 * - `planned`: before its first day.
 * - `running`: from its first to its last day, both included.
 * - `succeeded`: all the juz are read, or all the evenings.
 * - `not-kept`: the last day is passed, with work left. The creator may continue it, once.
 * - `not-held`: its first day came and fewer than two people were in. Only its creator knows.
 * - `stopped`: its creator stopped it.
 */
export type ChallengePhase =
  'planned' | 'running' | 'succeeded' | 'not-kept' | 'not-held' | 'stopped';

/** A person in the challenge. The creator is the first member. */
export interface Member {
  readonly userId: UserId;
  readonly joinedOn: LocalDate;
  /** The day the person left, or null while they are in. Nobody is told. */
  readonly leftOn: LocalDate | null;
}

export type InvitationAnswer = 'accepted' | 'declined';

/**
 * One row per invited person and per challenge: inviting again replaces it. A refusal stays in
 * the row (the server needs it) and is never shown to the creator.
 */
export interface Invitation {
  readonly inviteeId: UserId;
  readonly invitedBy: UserId;
  readonly invitedOn: LocalDate;
  readonly answer: InvitationAnswer | null;
  readonly answeredOn: LocalDate | null;
}

/**
 * What is common to every challenge. Every day is a `LocalDate` written by the phone of the
 * person who acted: two people do not share a calendar, a day can be a day apart.
 */
interface ChallengeBase {
  readonly id: string;
  readonly name: string;
  readonly creatorId: UserId;
  readonly createdOn: LocalDate;
  readonly startsOn: LocalDate;
  /** Days chosen at the creation: the khatma or the evenings count against it. */
  readonly durationDays: number;
  /** The last day, the days of an extension included. */
  readonly endsOn: LocalDate;
  /** The day the creator continued it; a challenge is continued once. */
  readonly extendedOn: LocalDate | null;
  readonly stoppedOn: LocalDate | null;
  /** In the order they joined, the creator first. People who left stay, with their day. */
  readonly members: readonly Member[];
  readonly invitations: readonly Invitation[];
}

/**
 * The 30 juz shared between friends: the 60 hizb of the memorial khatma, a juz being two hizb
 * held together. A khatma without a deceased person, with a date.
 */
export interface GroupKhatmaChallenge extends ChallengeBase {
  readonly kind: 'group-khatma';
  readonly shares: readonly HizbShare[];
  /** The day the last page was read; null while pages remain. */
  readonly completedOn: LocalDate | null;
}

export interface EveningRead {
  readonly userId: UserId;
  readonly day: LocalDate;
}

/** The same surah, every evening, each at home. */
export interface EveningSurahChallenge extends ChallengeBase {
  readonly kind: 'evening-surah';
  /** 1 to 114. */
  readonly surah: number;
  /** At most one row per person and per day. */
  readonly eveningReads: readonly EveningRead[];
}

export type Challenge = GroupKhatmaChallenge | EveningSurahChallenge;

/** A friend to invite, with the bond of the pair (the rules of the friends say what it allows). */
export interface Invitee {
  readonly userId: UserId;
  readonly bond: Bond;
}

/** What a person has on their plate already: the server counts it, the rules check it. */
export interface CreatorLoad {
  /** Challenges planned or running where the person is a member. */
  readonly activeChallenges: number;
  /** Challenges the account created today. */
  readonly createdToday: number;
}

interface NewChallengeBase {
  readonly id: string;
  readonly name: string;
  readonly creatorId: UserId;
  readonly today: LocalDate;
  readonly startsOn: LocalDate;
  readonly durationDays: number;
  /** At least one. */
  readonly invitees: readonly Invitee[];
  readonly load: CreatorLoad;
}

export interface NewGroupKhatma extends NewChallengeBase {
  readonly kind: 'group-khatma';
}

export interface NewEveningSurah extends NewChallengeBase {
  readonly kind: 'evening-surah';
  readonly surah: number;
}

export type NewChallenge = NewGroupKhatma | NewEveningSurah;

/** What a creator reads about an invitation: a refusal looks like an invitation not answered. */
export type InvitationSeenByCreator = 'joined' | 'waiting' | 'lapsed';

export type RhythmPlan =
  | { readonly kind: 'group-khatma'; readonly durationDays: number; readonly readerCount: number }
  | { readonly kind: 'evening-surah'; readonly surahPageCount: number };

export interface Rhythm {
  /** "About 5 pages a day each", at least 1. */
  readonly pagesPerPersonPerDay: number;
  /** True beyond 20 pages: the screen warns, it never forbids. */
  readonly isHeavy: boolean;
}

/** A juz as the others see it: its state and who holds it, never how far each one has read. */
export interface JuzCellView {
  readonly juz: number;
  readonly status: PartStatus;
  /** In the order the people joined. */
  readonly holderIds: readonly UserId[];
}

export interface KhatmaView {
  readonly kind: 'group-khatma';
  readonly juzTotal: number;
  /** "21 juz read together". */
  readonly juzDone: number;
  readonly juzReading: number;
  readonly juzFree: number;
  readonly cells: readonly JuzCellView[];
  /** My own parts, with my own pages: the only per-person numbers there are. */
  readonly mine: readonly MyPart[];
}

export interface EveningView {
  readonly kind: 'evening-surah';
  readonly surah: number;
  /** The evenings to read. */
  readonly eveningsTotal: number;
  /** The evenings read by at least one person, so far. */
  readonly eveningsRead: number;
  /** Who read this evening, in the order they joined. Who did not is never listed. */
  readonly readTonightIds: readonly UserId[];
  readonly iReadTonight: boolean;
  /** My evenings: nobody else's. */
  readonly myEvenings: number;
}

/** What one member sees of a challenge. Nobody is ranked in it. */
export interface ChallengeView {
  readonly id: string;
  readonly kind: ChallengeKind;
  readonly name: string;
  readonly creatorId: UserId;
  readonly isCreator: boolean;
  readonly phase: ChallengePhase;
  readonly startsOn: LocalDate;
  readonly endsOn: LocalDate;
  readonly durationDays: number;
  /** 1 on the first day; null before the start and after the end. */
  readonly dayNumber: number | null;
  /** The people still in, in the order they joined. */
  readonly participantIds: readonly UserId[];
  readonly progress: KhatmaView | EveningView;
  /** Days it took when it succeeded, the first and the last counted. */
  readonly daysTaken: number | null;
  /** Whether I may offer "Continue 10 days". */
  readonly canExtend: boolean;
}

/** What the invited person reads before answering. */
export interface InvitationPreview {
  readonly challengeId: string;
  readonly kind: ChallengeKind;
  readonly name: string;
  readonly creatorId: UserId;
  readonly startsOn: LocalDate;
  readonly endsOn: LocalDate;
  readonly durationDays: number;
  /** The people in so far; the others invited, who may refuse, are not listed. */
  readonly withIds: readonly UserId[];
}
