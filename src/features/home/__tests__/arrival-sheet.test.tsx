/**
 * The sheet of a hizb just finished (ui-award `hizb-done`, D91): the garden as it now stands, the
 * new element in gold, « Hizb N terminé », the next element, « Voir dans mon jardin » and a quieter
 * word to share.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';

import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { AppStoreProvider } from '@/store';
import { createTestAppStore } from '@/store/test-support/test-store';

import type { Arrival } from '../arrival';
import { ArrivalSheet } from '../arrival-sheet';

const ARRIVAL: Arrival = {
  hizb: 25,
  element: { kind: 'orange', hizb: 25, id: 'tree-25' },
  next: { kind: 'flowers', hizb: 26, id: 'flowers-26' },
};

describe('the sheet of a hizb finished (D91)', () => {
  it('shows the garden, the element in gold, the hizb as its title, and the two actions', async () => {
    await showLanguage('fr');
    const onDismiss = jest.fn();
    const onShare = jest.fn();
    await render(
      <AppStoreProvider store={createTestAppStore()}>
        <ArrivalSheet arrival={ARRIVAL} onDismiss={onDismiss} onShare={onShare} />
      </AppStoreProvider>,
    );
    expect(screen.getByTestId('home-arrival-garden')).toBeOnTheScreen();
    expect(screen.getByText('Un oranger pousse dans ton jardin')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Hizb 25 terminé' })).toBeOnTheScreen();
    expect(screen.getByText(/Prochain élément, au hizb 26/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Voir dans mon jardin' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Partager' }));
    expect(onShare).toHaveBeenCalledWith(expect.stringContaining('25'));
  });

  it('shows the element’s symbol when there is no store to draw the garden from', async () => {
    await showLanguage('fr');
    await render(<ArrivalSheet arrival={ARRIVAL} onDismiss={jest.fn()} onShare={jest.fn()} />);
    expect(screen.queryByTestId('home-arrival-garden')).toBeNull();
    expect(screen.getByRole('header', { name: 'Hizb 25 terminé' })).toBeOnTheScreen();
  });
});
