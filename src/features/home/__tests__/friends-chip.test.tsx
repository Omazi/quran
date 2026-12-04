import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { layout, pieceSizes } from '@/ui';
import { styleOf } from '@/ui/test-support/environment';

import { FriendsChip, hasFriendLine } from '../friends-chip';
import type { NeighbourGardens } from '../neighbours';

/** The glass of a light sky, as the home gives it. */
const GLASS = { appearance: 'light', veil: 0.5 } as const;

const FSI = '⁨';
const PDI = '⁩';

const neighbours: NeighbourGardens = {
  status: 'ready',
  gardens: [
    {
      userId: 'u1',
      name: 'Mostapha',
      initial: 'M',
      colorIndex: 0,
      // The garden is not drawn by the chip: only its name and news are.
      garden: {} as never,
      detail: { kind: 'watered', hizb: 43, days: 21 },
    },
  ],
};

describe('the line of the close ones, with a Latin first name in an Arabic sentence (D105)', () => {
  it('isolates the name so the Arabic sentence keeps its direction and the name stays first', async () => {
    await showLanguage('ar');
    await render(<FriendsChip neighbours={neighbours} onOpenFriend={jest.fn()} glass={GLASS} />);
    // A first-strong isolate: the name is laid out on its own and does not give the line its
    // direction (a Latin first letter would make the whole Arabic line read left to right).
    expect(screen.getByText(`${FSI}Mostapha${PDI}`)).toBeTruthy();
    expect(screen.getByTestId('home-friends-chip-text').props.children).toEqual([
      expect.anything(),
      ' · الحزب 43 · 21 يومًا متتاليًا',
    ]);
  });

  it('leaves VoiceOver the plain name', async () => {
    await showLanguage('ar');
    await render(<FriendsChip neighbours={neighbours} onOpenFriend={jest.fn()} glass={GLASS} />);
    expect(screen.getByTestId('home-friends-chip').props.accessibilityLabel).not.toContain(FSI);
  });
});

describe('the line of the close ones in a pill of glass (audit A à Z, défaut 20; 01-accueil.jpg)', () => {
  const glass = { appearance: 'light' as const, veil: 0.5 };

  it('lies on glass, so that it is seen to be touched, in a row of a 44-point target', async () => {
    await showLanguage('fr');
    await render(<FriendsChip neighbours={neighbours} onOpenFriend={jest.fn()} glass={glass} />);
    const chip = screen.getByTestId('home-friends-chip');
    expect(within(chip).getByTestId('home-friends-chip-glass')).toBeTruthy();
    expect(styleOf(chip).minHeight).toBe(layout.touchTarget);
    expect(styleOf(screen.getByTestId('home-friends-chip-glass')).minHeight).toBe(
      pieceSizes.friendsPill,
    );
    // Still one button that says whose garden it opens.
    expect(chip).toHaveProp('accessibilityRole', 'button');
    expect(chip).toHaveProp('accessibilityHint', 'Ouvre le jardin de Mostapha');
  });

  it('tells where it lies, for the sun to stand beside it', async () => {
    await showLanguage('fr');
    const onLayout = jest.fn();
    await render(
      <FriendsChip
        neighbours={neighbours}
        onOpenFriend={jest.fn()}
        glass={glass}
        onLayout={onLayout}
      />,
    );
    const layoutEvent = { nativeEvent: { layout: { x: 20, y: 0, width: 272, height: 44 } } };
    await fireEvent(screen.getByTestId('home-friends-chip'), 'layout', layoutEvent);
    expect(onLayout).toHaveBeenCalledWith({ x: 20, y: 0, width: 272, height: 44 });
  });

  it('is not there without friends to show', async () => {
    expect(hasFriendLine({ status: 'signed-out' })).toBe(false);
    expect(hasFriendLine(neighbours)).toBe(true);
  });
});
