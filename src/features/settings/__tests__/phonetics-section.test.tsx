/**
 * « Phonétique » in the settings (D58): the answer to « Tu lis l'arabe ? » can be changed here at
 * any time, as in the reader's Tт panel.
 */
import { fireEvent, screen, within } from '@testing-library/react-native';

import { GroupedList } from '@/ui';

import { PhoneticsSection } from '../phonetics-section';
import { renderWithStore } from '../test-support/render-with-store';

async function openSection(settings = {}) {
  return renderWithStore(
    <GroupedList>
      <PhoneticsSection />
    </GroupedList>,
    { settings },
  );
}

describe('the phonetics section of the settings', () => {
  it('shows what the reader shows, the tap on a word, the colours, and the owner’s line', async () => {
    await openSection({ phoneticDisplay: 'arabic-phonetic', phoneticWordTap: true });
    const display = within(screen.getByTestId('settings-phonetic-display'));
    expect(display.getByRole('radio', { name: 'Arabe + phonétique' })).toBeChecked();
    expect(display.getByRole('radio', { name: 'Arabe' })).not.toBeChecked();
    expect(screen.getByRole('switch', { name: 'Toucher un mot pour sa phonétique' })).toBeChecked();
    expect(screen.getByRole('switch', { name: 'Sons à soigner en couleur' })).toBeChecked();
    expect(screen.getByText(/le Coran reste l’arabe/)).toBeOnTheScreen();
  });

  it('changes the reader’s display and its two switches', async () => {
    const store = await openSection();
    await fireEvent.press(screen.getByRole('radio', { name: 'Phonétique seule' }));
    expect(store.getState().settings.phoneticDisplay).toBe('phonetic');
    await fireEvent.press(
      screen.getByRole('switch', { name: 'Toucher un mot pour sa phonétique' }),
    );
    expect(store.getState().settings.phoneticWordTap).toBe(true);
    await fireEvent.press(screen.getByRole('switch', { name: 'Sons à soigner en couleur' }));
    expect(store.getState().settings.phoneticColours).toBe(false);
  });
});
