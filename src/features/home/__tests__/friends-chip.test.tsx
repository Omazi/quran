import { render, screen } from '@testing-library/react-native';

import { showLanguage } from '@/features/garden/test-support/screen-conditions';

import { FriendsChip } from '../friends-chip';
import type { NeighbourGardens } from '../neighbours';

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
    await render(<FriendsChip neighbours={neighbours} onOpenFriend={jest.fn()} />);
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
    await render(<FriendsChip neighbours={neighbours} onOpenFriend={jest.fn()} />);
    expect(screen.getByTestId('home-friends-chip').props.accessibilityLabel).not.toContain(FSI);
  });
});
