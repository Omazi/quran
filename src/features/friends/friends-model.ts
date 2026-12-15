import type { GardenState } from '@/domain/garden';
import type { Gender } from '@/domain/shared/gender';
import type { LocalDate } from '@/domain/shared/local-date';
import type {
  FriendRequests,
  FriendView,
  Group,
  GroupId,
  LeaderboardPeriod,
  NamedLeaderboardEntry,
  PersonView,
  SharedLevel,
  UserId,
} from '@/domain/social';

import { AS_STORED, type DemoNaming } from './demo-names';

import { gardenStateOf, waterStatusOf, type WaterStatus } from './friend-garden';

/** What a friend's card shows: the picture of their garden, their hizb, their water. */
export interface FriendCard {
  readonly userId: UserId;
  readonly name: string;
  /** What the friend says they are; null when they have not said. Words about them follow it. */
  readonly gender: Gender | null;
  /** Null when the friend hides their garden or has not published it yet. */
  readonly garden: GardenState | null;
  readonly hizbCompleted: number | null;
  readonly water: WaterStatus | null;
  /** Days in a row they have watered; null when the garden is hidden. */
  readonly streakDays: number | null;
  /**
   * Their level, whose garden their card draws (D46, D162); null when they hide it (the first
   * garden is drawn: the style would tell the level). Absent: not known (the first garden).
   */
  readonly level?: number | null;
}

export interface PendingRequest {
  readonly userId: UserId;
  readonly name: string;
  /** The day the request was sent. */
  readonly sentOn: LocalDate;
  /**
   * My friends who are also theirs, as a number. The server does not give it yet (a function of
   * the server that answers with my own friends only: recommandation.md, section 6): 0 until then.
   */
  readonly mutualCount: number;
  /** A group we are both in; null when none, or until the server gives it. */
  readonly sharedGroupName: string | null;
}

/** A friend one could add to a group: their name, nothing else. */
export interface PersonLine {
  readonly userId: UserId;
  readonly name: string;
}

/**
 * How the Proches tab shows the requests (recommandation.md, section 1, validated by the owner on
 * 1 December 2026): nothing without one; the validated card for one; one row per person for two
 * or three; from four, or while requests are paused, one line that opens the page « Demandes ».
 */
export type RequestsLayout = 'none' | 'card' | 'rows' | 'line';

const MOST_REQUEST_ROWS = 3;

export function requestsLayoutOf(count: number, isPaused: boolean): RequestsLayout {
  if (!Number.isInteger(count) || count < 0) {
    throw new RangeError(`requestsLayoutOf: a count of requests is a whole number, got ${count}`);
  }
  if (count === 0) return 'none';
  if (isPaused || count > MOST_REQUEST_ROWS) return 'line';
  return count === 1 ? 'card' : 'rows';
}

/**
 * « Tu les connais peut-être » first (a friend or a group in common), then « Autres demandes »:
 * the strong green button exists only in the first group, so that no one accepts a stranger by
 * reflex (recommandation.md, section 2).
 */
export function splitRequests(requests: readonly PendingRequest[]): {
  known: readonly PendingRequest[];
  others: readonly PendingRequest[];
} {
  const isKnown = (request: PendingRequest) =>
    request.mutualCount > 0 || request.sharedGroupName !== null;
  return { known: requests.filter(isKnown), others: requests.filter((r) => !isKnown(r)) };
}

export interface GroupLine {
  readonly id: GroupId;
  readonly name: string;
  readonly memberCount: number;
}

/** The Proches tab once signed in. */
export interface FriendsModel {
  /** True while the data is invented: the screen says so (docs/specs/social.md, section 4). */
  readonly isDemonstration: boolean;
  /**
   * The gardens shown are examples, each marked "Exemple" (maquettes 2026-11-26, "friends"):
   * those of the demonstration, invented. Real friends, from the server, are never marked; the
   * examples are gone once the gardens are real ones.
   */
  readonly gardensAreExamples: boolean;
  /**
   * The person has no real friend yet (none at all, or only the demonstration's): the tab invites
   * with « Lis avec tes proches. », the QR buttons and an example week of a group, then is
   * today's screen as soon as a real friend exists (D114).
   */
  readonly isInvitation: boolean;
  /** Requests sent to me, which I can accept or decline. */
  readonly requests: readonly PendingRequest[];
  readonly friends: readonly FriendCard[];
  readonly groups: readonly GroupLine[];
}

export interface FriendsModelInput {
  readonly isDemonstration: boolean;
  readonly friends: readonly FriendView[];
  readonly requests: FriendRequests;
  readonly groups: readonly { readonly group: Group; readonly memberCount: number }[];
  readonly today: LocalDate;
  /** How the demonstration's names are written (D121); as stored by default. */
  readonly naming?: DemoNaming;
}

export function friendCardOf(
  friend: FriendView,
  today: LocalDate,
  naming: DemoNaming = AS_STORED,
): FriendCard {
  const { garden } = friend;
  return {
    userId: friend.userId,
    name: naming.person(friend.userId, friend.displayName),
    gender: friend.gender,
    garden: garden === null ? null : gardenStateOf(garden, today),
    hizbCompleted: garden === null ? null : garden.hizbCompleted,
    water: garden === null ? null : waterStatusOf(garden.lastWateredOn, today),
    streakDays: garden === null ? null : garden.streakDays,
    level: friend.level?.level ?? null,
  };
}

export function buildFriendsModel(input: FriendsModelInput): FriendsModel {
  const naming = input.naming ?? AS_STORED;
  return {
    isDemonstration: input.isDemonstration,
    gardensAreExamples: input.isDemonstration,
    isInvitation: input.isDemonstration || input.friends.length === 0,
    // Only what was sent to me: my own requests wait on the other side, and a search shows them.
    requests: input.requests.incoming.map(({ person, sentOn }) => ({
      userId: person.userId,
      name: naming.person(person.userId, person.displayName),
      sentOn,
      mutualCount: 0,
      sharedGroupName: null,
    })),
    friends: input.friends.map((friend) => friendCardOf(friend, input.today, naming)),
    groups: input.groups.map(({ group, memberCount }) => ({
      id: group.id,
      name: naming.group(group.id, group.name),
      memberCount,
    })),
  };
}

/** A friend's page. */
export type FriendPageModel =
  | {
      readonly status: 'friend';
      readonly isDemonstration: boolean;
      readonly card: FriendCard;
      /** Null when the friend hides their garden or has not published it. */
      readonly streakDays: number | null;
      /** Level, badges and reading counters; null when the friend hides them (D23, D37). */
      readonly level: SharedLevel | null;
      /** One encouragement per friend and per day (rule 7): true once today's is sent. */
      readonly encouragedToday: boolean;
    }
  | {
      /** Someone who is not, or no longer, my friend: their name only (rule 4). */
      readonly status: 'not-friend';
      readonly isDemonstration: boolean;
      readonly userId: UserId;
      readonly name: string;
    }
  /** A block separates us, or the person does not exist: the same answer (rule 3). */
  | { readonly status: 'unavailable'; readonly isDemonstration: boolean };

export interface FriendPageInput {
  readonly isDemonstration: boolean;
  readonly view: PersonView | null;
  readonly encouragedToday: boolean;
  readonly today: LocalDate;
  readonly naming?: DemoNaming;
}

export function buildFriendPageModel(input: FriendPageInput): FriendPageModel {
  const { view, isDemonstration } = input;
  const naming = input.naming ?? AS_STORED;
  if (view === null || view.kind === 'self') return { status: 'unavailable', isDemonstration };
  if (view.kind === 'other') {
    const name = naming.person(view.userId, view.displayName);
    return { status: 'not-friend', isDemonstration, userId: view.userId, name };
  }
  return {
    status: 'friend',
    isDemonstration,
    card: friendCardOf(view, input.today, naming),
    streakDays: view.garden === null ? null : view.garden.streakDays,
    level: view.level,
    encouragedToday: input.encouragedToday,
  };
}

export interface LeaderboardLine {
  readonly userId: UserId;
  readonly name: string;
  readonly rank: number;
  readonly newPages: number;
  readonly isMe: boolean;
}

export interface GroupModel {
  readonly isDemonstration: boolean;
  readonly id: GroupId;
  readonly name: string;
  readonly period: LeaderboardPeriod['kind'];
  readonly leaderboard: readonly LeaderboardLine[];
  /** My friends who are not in the group yet: who I can add (rule 8, without their consent, D36). */
  readonly friendsToAdd: readonly PersonLine[];
}

export interface GroupModelInput {
  readonly isDemonstration: boolean;
  readonly group: Group;
  readonly period: LeaderboardPeriod['kind'];
  readonly leaderboard: readonly NamedLeaderboardEntry[];
  readonly memberIds: readonly UserId[];
  readonly friends: readonly FriendView[];
  readonly myId: UserId;
  readonly naming?: DemoNaming;
}

export function buildGroupModel(input: GroupModelInput): GroupModel {
  const members = new Set(input.memberIds);
  const naming = input.naming ?? AS_STORED;
  return {
    isDemonstration: input.isDemonstration,
    id: input.group.id,
    name: naming.group(input.group.id, input.group.name),
    period: input.period,
    leaderboard: input.leaderboard.map((entry) => ({
      userId: entry.userId,
      name: naming.person(entry.userId, entry.displayName),
      rank: entry.rank,
      newPages: entry.newPages,
      isMe: entry.userId === input.myId,
    })),
    friendsToAdd: input.friends
      .filter((friend) => !members.has(friend.userId))
      .map((friend) => ({
        userId: friend.userId,
        name: naming.person(friend.userId, friend.displayName),
      })),
  };
}
