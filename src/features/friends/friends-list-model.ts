import type { UserId } from '@/domain/social';

import type { FriendCard } from './friends-model';

/**
 * The list of friends at any scale (/home/claude/gen/invitations/recommandation.md, section 7,
 * validated by the owner on 1 December 2026): a big card per friend up to six, one compact row
 * per friend from seven, the rows by letter with an index at the edge from thirty. « Ont soif »
 * from three days without water. Pinned friends stay big above the rows (five at most); with no
 * one pinned, the three friends encouraged most.
 */
export const FRIENDS_LIST_CONFIG = Object.freeze({
  /** From this many friends, a compact row each instead of a big card. */
  compactFrom: 7,
  /** From this many friends, the rows go by letter and the index shows at the edge. */
  indexedFrom: 30,
  /** Days without water from which a friend's garden is thirsty (« Ont soif »). */
  thirstyAfterDays: 3,
  /** Friends shown big above the rows when none is pinned. */
  featuredCount: 3,
  /** Friends one may pin. */
  mostPinned: 5,
});

/** `cards`: a big card per friend. `compact`: a row per friend. `indexed`: rows by letter. */
export type FriendsLayout = 'cards' | 'compact' | 'indexed';

export function friendsLayoutOf(count: number): FriendsLayout {
  if (!Number.isInteger(count) || count < 0) {
    throw new RangeError(`friendsLayoutOf: a count of friends is a whole number, got ${count}`);
  }
  if (count >= FRIENDS_LIST_CONFIG.indexedFrom) return 'indexed';
  if (count >= FRIENDS_LIST_CONFIG.compactFrom) return 'compact';
  return 'cards';
}

/** The three filters of the list (« Tous », « Aujourd’hui », « Ont soif »). */
export type FriendsFilter = 'all' | 'today' | 'thirsty';

/** Days since the friend last watered: 0 today; null when never, or when the garden is hidden. */
function daysSinceWater(card: FriendCard): number | null {
  const water = card.water;
  if (water === null || water.kind === 'never') return null;
  return water.kind === 'today' ? 0 : water.days;
}

/** Thirsty: three days or more without water (owner, 1 December 2026). */
export function isThirstyFriend(card: FriendCard): boolean {
  const days = daysSinceWater(card);
  return days !== null && days >= FRIENDS_LIST_CONFIG.thirstyAfterDays;
}

/** The water of a compact row, in its short form (« 9 jours sans eau »). */
export type ShortWater =
  | { readonly kind: 'today' }
  | { readonly kind: 'yesterday' }
  | { readonly kind: 'dry'; readonly days: number }
  | { readonly kind: 'never' };

export function shortWaterOf(card: FriendCard): ShortWater | null {
  const water = card.water;
  if (water === null) return null;
  if (water.kind === 'never') return { kind: 'never' };
  if (water.kind === 'today') return { kind: 'today' };
  return water.days === 1 ? { kind: 'yesterday' } : { kind: 'dry', days: water.days };
}

export interface FilterCounts {
  readonly all: number;
  readonly today: number;
  readonly thirsty: number;
}

export function filterCountsOf(cards: readonly FriendCard[]): FilterCounts {
  return {
    all: cards.length,
    today: cards.filter((card) => daysSinceWater(card) === 0).length,
    thirsty: cards.filter(isThirstyFriend).length,
  };
}

function collatorOf(language: string): Intl.Collator {
  return new Intl.Collator(language, { sensitivity: 'base', numeric: true });
}

/**
 * The friends a filter keeps, in the order the list shows them. By the water (today first, then
 * by the days since it; never watered and hidden gardens last) until thirty friends; by name in
 * the language of the interface from thirty; the thirstiest first under « Ont soif ».
 */
export function orderedFriends(
  cards: readonly FriendCard[],
  filter: FriendsFilter,
  layout: FriendsLayout,
  language: string,
): readonly FriendCard[] {
  const collator = collatorOf(language);
  const byName = (a: FriendCard, b: FriendCard) => collator.compare(a.name, b.name);
  const kept = cards.filter((card) =>
    filter === 'all'
      ? true
      : filter === 'today'
        ? daysSinceWater(card) === 0
        : isThirstyFriend(card),
  );
  if (filter === 'thirsty') {
    return [...kept].sort(
      (a, b) => (daysSinceWater(b) ?? 0) - (daysSinceWater(a) ?? 0) || byName(a, b),
    );
  }
  if (layout === 'indexed') return [...kept].sort(byName);
  // A hidden garden after one never watered: there is nothing to say of it at all.
  const rank = (card: FriendCard) =>
    card.water === null
      ? Number.MAX_SAFE_INTEGER
      : (daysSinceWater(card) ?? Number.MAX_SAFE_INTEGER - 1);
  return [...kept].sort((a, b) => rank(a) - rank(b) || byName(a, b));
}

/** The sign under which a name that does not start with a letter is filed. */
const OTHER_SIGN = '#';

/**
 * The letter a name is filed under: its first letter in capitals, without its accent (É → E, as
 * the Contacts of the phone file it); an Arabic letter without its hamza (أ → ا).
 */
export function letterOf(name: string, language: string): string {
  const first = [...name.trim().normalize('NFD')][0];
  if (first === undefined || !/\p{L}/u.test(first)) return OTHER_SIGN;
  return first.toLocaleUpperCase(language);
}

export interface FriendsSection {
  readonly letter: string;
  readonly friends: readonly FriendCard[];
}

/** An ordered list cut into one section per letter, in the order of the list. */
export function sectionsOf(
  ordered: readonly FriendCard[],
  language: string,
): readonly FriendsSection[] {
  const sections: { letter: string; friends: FriendCard[] }[] = [];
  for (const card of ordered) {
    const letter = letterOf(card.name, language);
    const last = sections[sections.length - 1];
    if (last !== undefined && last.letter === letter) last.friends.push(card);
    else sections.push({ letter, friends: [card] });
  }
  return sections;
}

/** The letters of the index: those that have someone, in order. */
export function indexLettersOf(sections: readonly FriendsSection[]): readonly string[] {
  return sections.map((section) => section.letter);
}

/** What the phone keeps of how close friends are: who is pinned, how often each was encouraged. */
export interface Closeness {
  /** In the order they were pinned. */
  readonly pinned: readonly UserId[];
  /** Encouragements sent from this phone, per friend. */
  readonly encouragements: Readonly<Record<UserId, number>>;
}

export const NO_CLOSENESS: Closeness = Object.freeze({ pinned: [], encouragements: {} });

/**
 * Who stays big above the rows: the pinned friends who are still friends, in the order they were
 * pinned; with no one pinned, the three encouraged most, completed by the first friends of the
 * list (the owner's choice of 1 December 2026; recommandation.md: « à défaut, les trois premiers
 * proches ajoutés »).
 */
export function featuredFriends(
  cards: readonly FriendCard[],
  closeness: Closeness,
): readonly FriendCard[] {
  const byId = new Map(cards.map((card) => [card.userId, card]));
  const pinned = closeness.pinned
    .map((userId) => byId.get(userId))
    .filter((card): card is FriendCard => card !== undefined)
    .slice(0, FRIENDS_LIST_CONFIG.mostPinned);
  if (pinned.length > 0) return pinned;
  const countOf = (card: FriendCard) => closeness.encouragements[card.userId] ?? 0;
  const position = new Map(cards.map((card, index) => [card.userId, index]));
  return [...cards]
    .sort(
      (a, b) =>
        countOf(b) - countOf(a) || (position.get(a.userId) ?? 0) - (position.get(b.userId) ?? 0),
    )
    .slice(0, FRIENDS_LIST_CONFIG.featuredCount);
}
