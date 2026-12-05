/**
 * The list of friends at scale (recommandation.md, section 7, and the owner's decisions of
 * 1 December 2026; D94): rows from seven friends, letters and the index from thirty, the pinned
 * friends big, « Ont soif » from three days without water, the heart alone on a row.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { previewGardenState } from '@/features/garden';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import {
  renderOnIOS,
  touchTargetHeight,
  type RenderedElement,
} from '@/ui/test-support/environment';

import { NO_CLOSENESS, type Closeness } from '../friends-list-model';
import { FriendsListScreen } from '../friends-list-screen';
import type { FriendCard, FriendsModel } from '../friends-model';
import type { FriendsListActions } from '../use-friends';

const PLANTS = [
  'Amandier',
  'Bambou',
  'Cèdre',
  'Dattier',
  'Érable',
  'Figuier',
  'Grenadier',
  'Hêtre',
  'Iris',
  'Jasmin',
  'Kaki',
  'Laurier',
  'Magnolia',
  'Néflier',
  'Olivier',
  'Palmier',
  'Quinoa',
  'Romarin',
  'Sauge',
  'Tilleul',
  'Ulmaire',
  'Verveine',
  'Wasabi',
  'Xérès',
  'Yuzu',
  'Zinnia',
  'Abricotier',
  'Bouleau',
  'Citronnier',
  'Dahlia',
];

/** Days without water: every fourth friend is thirsty, the others watered today or yesterday. */
function cardsOf(count: number): FriendCard[] {
  return PLANTS.slice(0, count).map((name, index) => {
    const days = index % 4 === 3 ? 3 + index : index % 2;
    return {
      userId: `id-${index}`,
      name,
      gender: null,
      garden: previewGardenState({ hizbCompleted: 10 + index }),
      hizbCompleted: 10 + index,
      water: days === 0 ? { kind: 'today' } : { kind: 'days-ago', days },
      streakDays: 0,
    };
  });
}

function modelOf(count: number): FriendsModel {
  return {
    isDemonstration: true,
    gardensAreExamples: true,
    // Only the demonstration is an example; the list is looked at as a real one at every size.
    isInvitation: count === 0,
    requests: [],
    friends: cardsOf(count),
    groups: [],
  };
}

function actionsFor(): FriendsListActions & { sendWater: jest.Mock; setPinned: jest.Mock } {
  return {
    openFriend: jest.fn(),
    openGroup: jest.fn(),
    addFriend: jest.fn(),
    createGroup: jest.fn(),
    accept: jest.fn(),
    decline: jest.fn(),
    scan: jest.fn(),
    shareInvite: jest.fn(),
    sendWater: jest.fn(),
    hasSentWater: () => false,
    setPinned: jest.fn(),
  };
}

async function show(count: number, closeness: Closeness = NO_CLOSENESS) {
  const actions = actionsFor();
  await render(
    <FriendsListScreen
      model={modelOf(count)}
      refusal={null}
      actions={actions}
      closeness={closeness}
    />,
  );
  return actions;
}

beforeEach(async () => {
  await showLanguage('fr');
});

/** The same list, as an iPhone receives it: the system context menus are there. */
async function showOnIOS(count: number, closeness: Closeness = NO_CLOSENESS) {
  const actions = actionsFor();
  await renderOnIOS(
    <FriendsListScreen
      model={modelOf(count)}
      refusal={null}
      actions={actions}
      closeness={closeness}
    />,
  );
  return actions;
}

/** The commands of a friend's context menu (touch and hold), as SwiftUI buttons. */
function menuOf(userId: string): RenderedElement[] {
  return screen
    .getByTestId(`friend-menu-${userId}`)
    .queryAll(
      ({ props }) => typeof props.label === 'string' && typeof props.systemImage === 'string',
    );
}

describe('touch and hold a friend (owner’s choice, D97)', () => {
  it('pins a friend from the context menu of their card', async () => {
    const actions = await showOnIOS(3);
    const items = menuOf('id-1');
    expect(items.map(({ props }) => [props.label, props.systemImage])).toEqual([
      ['Épingler', 'pin'],
    ]);
    await fireEvent(items[0]!, 'buttonPress');
    expect(actions.setPinned).toHaveBeenCalledWith('id-1', true);
  });

  it('pins a friend from the context menu of their row, and unpins one already pinned', async () => {
    const actions = await showOnIOS(8, { ...NO_CLOSENESS, pinned: ['id-6'] });
    const pin = menuOf('id-2');
    expect(pin.map(({ props }) => props.label)).toEqual(['Épingler']);
    await fireEvent(pin[0]!, 'buttonPress');
    expect(actions.setPinned).toHaveBeenCalledWith('id-2', true);
    const unpin = menuOf('id-6');
    expect(unpin.map(({ props }) => [props.label, props.systemImage])).toEqual([
      ['Ne plus épingler', 'pin.slash'],
    ]);
    await fireEvent(unpin[0]!, 'buttonPress');
    expect(actions.setPinned).toHaveBeenCalledWith('id-6', false);
  });

  it('hides « Épingler » once five friends are pinned, as VoiceOver does', async () => {
    await showOnIOS(8, {
      ...NO_CLOSENESS,
      pinned: ['id-0', 'id-1', 'id-3', 'id-4', 'id-5'],
    });
    expect(menuOf('id-2')).toEqual([]);
    expect(screen.getByTestId('friend-card-id-2').props.accessibilityActions).not.toContainEqual(
      expect.objectContaining({ name: 'pin' }),
    );
    expect(menuOf('id-0').map(({ props }) => props.label)).toEqual(['Ne plus épingler']);
  });
});

describe('up to six friends', () => {
  it('shows a big card each, and no row, filter or index', async () => {
    await show(6);
    expect(screen.getByTestId('friends-cards')).toBeOnTheScreen();
    expect(screen.queryByTestId('friends-filters')).toBeNull();
    expect(screen.queryByTestId('friend-row-id-0')).toBeNull();
  });
});

describe('from seven friends', () => {
  it('shows one compact row per friend, those who watered today first', async () => {
    await show(8);
    const rows = screen.getByTestId('friends-rows');
    const names = rows
      .queryAll(
        ({ props }) => typeof props.testID === 'string' && props.testID.startsWith('friend-row-'),
      )
      .map(({ props }) => props.testID);
    expect(names.slice(0, 4)).toEqual([
      'friend-row-id-0',
      'friend-row-id-2',
      'friend-row-id-4',
      'friend-row-id-6',
    ]);
  });

  it('keeps the three friends encouraged most big above the rows when no one is pinned', async () => {
    await show(8, { pinned: [], encouragements: { 'id-5': 3, 'id-1': 2, 'id-7': 1 } });
    const featured = screen.getByTestId('friends-featured');
    const ids = featured
      .queryAll(
        ({ props }) =>
          typeof props.testID === 'string' && /^friend-featured-[^-]+-\d+$/.test(props.testID),
      )
      .map(({ props }) => props.testID);
    expect(ids).toEqual(['friend-featured-id-5', 'friend-featured-id-1', 'friend-featured-id-7']);
  });

  it('shows the pinned friends instead, in the order they were pinned', async () => {
    await show(8, { pinned: ['id-6'], encouragements: { 'id-5': 3 } });
    expect(screen.getByTestId('friend-featured-id-6')).toBeOnTheScreen();
    expect(screen.queryByTestId('friend-featured-id-5')).toBeNull();
  });

  it('says the short water of a thirsty garden, and offers it water on full green', async () => {
    await show(8);
    // Dattier (index 3) has had no water for 6 days.
    expect(screen.getByTestId('friend-card-id-3')).toHaveProp(
      'accessibilityLabel',
      expect.stringContaining('Hizb 13 · 6 jours sans\u00a0eau'),
    );
    expect(screen.getByTestId('friend-card-id-3')).toHaveProp('accessibilityActions', [
      { name: 'gesture', label: 'Envoyer de l’eau à Dattier' },
      { name: 'pin', label: 'Épingler' },
    ]);
  });

  it('encourages with a heart alone, 44 points round, named for VoiceOver, then says it in words', async () => {
    jest.useFakeTimers();
    const actions = await show(8);
    const heart = screen.getByTestId('friend-gesture-id-0', { includeHiddenElements: true });
    expect(heart).toHaveStyle({ width: 44, height: 44 });
    expect(screen.getByTestId('friend-card-id-0')).toHaveProp(
      'accessibilityActions',
      expect.arrayContaining([{ name: 'gesture', label: 'Encourager Amandier' }]),
    );
    await fireEvent.press(heart);
    expect(actions.sendWater).toHaveBeenCalledWith('id-0');
    expect(screen.getByTestId('friends-toast')).toHaveTextContent(
      'Encouragement envoyé à Amandier',
    );
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(screen.queryByTestId('friends-toast')).toBeNull();
    jest.useRealTimers();
  });

  it('pins a friend from VoiceOver’s actions', async () => {
    const actions = await show(8);
    await fireEvent(screen.getByTestId('friend-card-id-2'), 'accessibilityAction', {
      nativeEvent: { actionName: 'pin' },
    });
    expect(actions.setPinned).toHaveBeenCalledWith('id-2', true);
  });

  it('filters « Ont soif » from three days without water, the thirstiest first', async () => {
    await show(8);
    const thirsty = screen.getByTestId('friends-filters-thirsty');
    expect(thirsty).toHaveProp('accessibilityLabel', 'Ont soif, 2 proches');
    expect(touchTargetHeight(thirsty)).toBeGreaterThanOrEqual(36);
    await fireEvent.press(thirsty);
    expect(thirsty).toHaveProp('accessibilityState', { selected: true });
    const rows = screen
      .getByTestId('friends-rows')
      .queryAll(
        ({ props }) => typeof props.testID === 'string' && props.testID.startsWith('friend-row-'),
      )
      .map(({ props }) => props.testID);
    expect(rows).toEqual(['friend-row-id-7', 'friend-row-id-3']);
  });
});

describe('from thirty friends', () => {
  it('goes by letter, with the index at the edge, one adjustable element for VoiceOver', async () => {
    await show(30);
    expect(screen.getByRole('header', { name: 'A' })).toBeOnTheScreen();
    const index = screen.getByTestId('friends-index');
    expect(index).toHaveProp('accessibilityRole', 'adjustable');
    expect(index).toHaveProp('accessibilityLabel', 'Aller à une lettre');
  });

  it('keeps the rows of « Aujourd’hui » without letters', async () => {
    await show(30);
    await fireEvent.press(screen.getByTestId('friends-filters-today'));
    expect(screen.queryByRole('header', { name: 'A' })).toBeNull();
    expect(screen.queryByTestId('friends-index')).toBeNull();
  });
});

describe('in Arabic', () => {
  it('writes the rows and the filters in Arabic', async () => {
    await showLanguage('ar');
    await show(8);
    expect(screen.getByTestId('friends-filters-thirsty')).toHaveProp(
      'accessibilityLabel',
      expect.stringContaining('عطشى'),
    );
  });
});
