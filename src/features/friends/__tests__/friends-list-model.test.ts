import type { FriendCard } from '../friends-model';
import {
  FRIENDS_LIST_CONFIG,
  featuredFriends,
  filterCountsOf,
  friendsLayoutOf,
  indexLettersOf,
  isThirstyFriend,
  letterOf,
  orderedFriends,
  sectionsOf,
  shortWaterOf,
} from '../friends-list-model';

function card(name: string, waterDays: number | 'never' | 'hidden', id = name): FriendCard {
  const hidden = waterDays === 'hidden';
  return {
    userId: id,
    name,
    gender: null,
    garden: null,
    hizbCompleted: hidden ? null : 10,
    water: hidden
      ? null
      : waterDays === 'never'
        ? { kind: 'never' }
        : waterDays === 0
          ? { kind: 'today' }
          : { kind: 'days-ago', days: waterDays },
    streakDays: hidden ? null : 0,
  };
}

describe('friendsLayoutOf (owner, 1 December 2026: rows from 7, letters and index from 30)', () => {
  it('shows a big card per friend up to six friends', () => {
    expect(friendsLayoutOf(0)).toBe('cards');
    expect(friendsLayoutOf(1)).toBe('cards');
    expect(friendsLayoutOf(6)).toBe('cards');
  });

  it('turns to one compact row per friend from seven friends', () => {
    expect(friendsLayoutOf(7)).toBe('compact');
    expect(friendsLayoutOf(29)).toBe('compact');
  });

  it('orders by letter with an index from thirty friends', () => {
    expect(friendsLayoutOf(30)).toBe('indexed');
    expect(friendsLayoutOf(120)).toBe('indexed');
  });

  it('refuses a count that is not a whole number of friends', () => {
    expect(() => friendsLayoutOf(-1)).toThrow(RangeError);
    expect(() => friendsLayoutOf(2.5)).toThrow(RangeError);
  });

  it('keeps its thresholds in one place', () => {
    expect(FRIENDS_LIST_CONFIG).toMatchObject({ compactFrom: 7, indexedFrom: 30 });
  });
});

describe('isThirstyFriend (owner, 1 December 2026: from 3 days without water)', () => {
  it('is thirsty from three days without water', () => {
    expect(isThirstyFriend(card('A', 3))).toBe(true);
    expect(isThirstyFriend(card('A', 9))).toBe(true);
  });

  it('is not thirsty today, yesterday or two days ago', () => {
    expect(isThirstyFriend(card('A', 0))).toBe(false);
    expect(isThirstyFriend(card('A', 1))).toBe(false);
    expect(isThirstyFriend(card('A', 2))).toBe(false);
  });

  it('says nothing of a garden never watered or hidden', () => {
    expect(isThirstyFriend(card('A', 'never'))).toBe(false);
    expect(isThirstyFriend(card('A', 'hidden'))).toBe(false);
  });
});

describe('shortWaterOf: the water of a compact row', () => {
  it('names today and yesterday, and counts the days of a garden without water', () => {
    expect(shortWaterOf(card('A', 0))).toEqual({ kind: 'today' });
    expect(shortWaterOf(card('A', 1))).toEqual({ kind: 'yesterday' });
    expect(shortWaterOf(card('A', 2))).toEqual({ kind: 'dry', days: 2 });
    expect(shortWaterOf(card('A', 9))).toEqual({ kind: 'dry', days: 9 });
    expect(shortWaterOf(card('A', 'never'))).toEqual({ kind: 'never' });
    expect(shortWaterOf(card('A', 'hidden'))).toBeNull();
  });
});

describe('filterCountsOf: the counts the filters say', () => {
  it('counts everyone, those who watered today, and those who are thirsty', () => {
    const cards = [card('A', 0), card('B', 0), card('C', 1), card('D', 3), card('E', 8)];
    expect(filterCountsOf(cards)).toEqual({ all: 5, today: 2, thirsty: 2 });
  });
});

describe('orderedFriends', () => {
  const cards = [
    card('Cèdre', 2),
    card('amandier', 1),
    card('Bambou', 0),
    card('Dattier', 9),
    card('Figuier', 4),
    card('Érable', 0),
  ];

  it('puts those who watered today first, then the others by the days since their water', () => {
    expect(orderedFriends(cards, 'all', 'compact', 'fr').map((c) => c.name)).toEqual([
      'Bambou',
      'Érable',
      'amandier',
      'Cèdre',
      'Figuier',
      'Dattier',
    ]);
  });

  it('orders everyone by name, in the language of the interface, from thirty friends', () => {
    expect(orderedFriends(cards, 'all', 'indexed', 'fr').map((c) => c.name)).toEqual([
      'amandier',
      'Bambou',
      'Cèdre',
      'Dattier',
      'Érable',
      'Figuier',
    ]);
  });

  it('keeps only those who watered today under « Aujourd’hui »', () => {
    expect(orderedFriends(cards, 'today', 'indexed', 'fr').map((c) => c.name)).toEqual([
      'Bambou',
      'Érable',
    ]);
  });

  it('puts the thirstiest first under « Ont soif »', () => {
    expect(orderedFriends(cards, 'thirsty', 'compact', 'fr').map((c) => c.name)).toEqual([
      'Dattier',
      'Figuier',
    ]);
  });

  it('puts a hidden garden and one never watered after the others', () => {
    const more = [card('Zed', 'hidden'), card('Yuzu', 'never'), card('Abricot', 5)];
    expect(orderedFriends(more, 'all', 'compact', 'fr').map((c) => c.name)).toEqual([
      'Abricot',
      'Yuzu',
      'Zed',
    ]);
  });
});

describe('letterOf and sectionsOf: the letters of the list and its index', () => {
  it('takes the first letter in capitals, without its accent', () => {
    expect(letterOf('érable', 'fr')).toBe('E');
    expect(letterOf('Œillet', 'fr')).toBe('Œ');
    expect(letterOf('çèdre', 'fr')).toBe('C');
  });

  it('keeps an Arabic first letter as it is', () => {
    expect(letterOf('مصطفى', 'ar')).toBe('م');
    expect(letterOf('أحمد', 'ar')).toBe('ا');
  });

  it('gathers what is not a letter under one sign', () => {
    expect(letterOf('42', 'fr')).toBe('#');
    expect(letterOf('', 'fr')).toBe('#');
  });

  it('cuts an ordered list into one section per letter, in order', () => {
    const ordered = orderedFriends(
      [card('Bambou', 0), card('Amandier', 0), card('Amandier 2', 1), card('bouleau', 1)],
      'all',
      'indexed',
      'fr',
    );
    const sections = sectionsOf(ordered, 'fr');
    expect(sections.map((section) => section.letter)).toEqual(['A', 'B']);
    expect(sections[0]?.friends.map((c) => c.name)).toEqual(['Amandier', 'Amandier 2']);
    expect(indexLettersOf(sections)).toEqual(['A', 'B']);
  });
});

describe('featuredFriends: who stays big above the rows', () => {
  const cards = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map((name) => card(name, 0));

  it('shows the pinned friends, in the order they were pinned', () => {
    const featured = featuredFriends(cards, { pinned: ['E', 'B'], encouragements: {} });
    expect(featured.map((c) => c.userId)).toEqual(['E', 'B']);
  });

  it('forgets a pinned friend who is no longer a friend', () => {
    const featured = featuredFriends(cards, { pinned: ['Z', 'C'], encouragements: {} });
    expect(featured.map((c) => c.userId)).toEqual(['C']);
  });

  it('shows the three most encouraged when no one is pinned', () => {
    const featured = featuredFriends(cards, {
      pinned: [],
      encouragements: { D: 4, G: 9, A: 1, H: 4 },
    });
    expect(featured.map((c) => c.userId)).toEqual(['G', 'D', 'H']);
  });

  it('completes with the first friends of the list when few were encouraged', () => {
    const featured = featuredFriends(cards, { pinned: [], encouragements: { F: 2 } });
    expect(featured.map((c) => c.userId)).toEqual(['F', 'A', 'B']);
  });

  it('shows the first three friends before any encouragement', () => {
    const featured = featuredFriends(cards, { pinned: [], encouragements: {} });
    expect(featured.map((c) => c.userId)).toEqual(['A', 'B', 'C']);
  });
});
