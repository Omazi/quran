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

  // D122, point 10: the name is made for a title (« Parterre »); inside the sentence it is a
  // common noun, in small letters, as the mockup writes it (`j3-feuille-fr.jpg`: « … : dallage. »).
  it.each([
    ['fr', 'Prochain élément, au hizb 26 : fleurs.'],
    ['en', 'Next element, at hizb 26: flowers.'],
  ] as const)(
    'writes the next element in small letters inside its sentence (%s)',
    async (language, line) => {
      await showLanguage(language);
      await render(<ArrivalSheet arrival={ARRIVAL} onDismiss={jest.fn()} onShare={jest.fn()} />);
      expect(screen.getByText(line)).toBeOnTheScreen();
    },
  );

  it('shows the element’s symbol when there is no store to draw the garden from', async () => {
    await showLanguage('fr');
    await render(<ArrivalSheet arrival={ARRIVAL} onDismiss={jest.fn()} onShare={jest.fn()} />);
    expect(screen.queryByTestId('home-arrival-garden')).toBeNull();
    expect(screen.getByRole('header', { name: 'Hizb 25 terminé' })).toBeOnTheScreen();
  });

  describe('the first hizb: the line that says how the water keeps flowing (D112)', () => {
    const FIRST: Arrival = {
      hizb: 1,
      element: { kind: 'channels', hizb: 1, id: 'channels' },
      next: { kind: 'paving', hizb: 2, id: 'paving' },
    };
    const LINES = {
      fr: 'Une page par jour suffit à la faire couler.',
      en: 'One page a day keeps it flowing.',
      ar: 'صفحة كل يوم تكفي ليظلّ الماء جاريًا.',
    } as const;

    it.each(['fr', 'en', 'ar'] as const)(
      'says it in %s, with the key already written',
      async (language) => {
        await showLanguage(language);
        await render(<ArrivalSheet arrival={FIRST} onDismiss={jest.fn()} onShare={jest.fn()} />);
        expect(screen.getByText(LINES[language])).toBeOnTheScreen();
      },
    );

    it('comes before the next element, under the title', async () => {
      await showLanguage('fr');
      await render(<ArrivalSheet arrival={FIRST} onDismiss={jest.fn()} onShare={jest.fn()} />);
      const texts = screen
        .getAllByText(/./)
        .map((node) => node.props.children as unknown)
        .filter((child): child is string => typeof child === 'string');
      expect(texts.indexOf('Hizb 1 terminé')).toBeLessThan(texts.indexOf(LINES.fr));
      expect(texts.indexOf(LINES.fr)).toBeLessThan(
        texts.findIndex((text) => text.startsWith('Prochain élément')),
      );
    });

    it('is for the first hizb only', async () => {
      await showLanguage('fr');
      await render(<ArrivalSheet arrival={ARRIVAL} onDismiss={jest.fn()} onShare={jest.fn()} />);
      expect(screen.queryByText(LINES.fr)).toBeNull();
    });
  });
});
