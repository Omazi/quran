/**
 * « Phonétique » in the settings (D58): the answer to « Tu lis l'arabe ? » can be changed here at
 * any time. Since D110 it is one choice, the four rows of the reader's « Affichage » (D91), in the
 * « Lecture » group; the colour of the hard sounds follows while phonetics are shown.
 */
import { fireEvent, screen, within } from '@testing-library/react-native';

import { GroupedList, ListSection } from '@/ui';

import { PhoneticsRows } from '../phonetics-section';
import { renderWithStore } from '../test-support/render-with-store';

async function openRows(settings = {}) {
  return renderWithStore(
    <GroupedList>
      <ListSection>
        <PhoneticsRows />
      </ListSection>
    </GroupedList>,
    { settings },
  );
}

describe('the phonetics of the settings', () => {
  it('names the four choices of the reader, the stored one chosen', async () => {
    await openRows({ phoneticDisplay: 'arabic', phoneticWordTap: true });
    const choice = within(screen.getByTestId('settings-phonetics'));
    expect(choice.getByRole('radio', { name: 'Au toucher' })).toBeChecked();
    for (const name of ['Aucune', 'Sous chaque verset', 'Phonétique seule']) {
      expect(choice.getByRole('radio', { name })).not.toBeChecked();
    }
    expect(screen.getByTestId('settings-phonetics')).toHaveProp('accessibilityLabel', 'Phonétique');
  });

  it('stores the display and the tap on a word of each choice', async () => {
    const store = await openRows();
    await fireEvent.press(screen.getByRole('radio', { name: 'Au toucher' }));
    expect(store.getState().settings.phoneticDisplay).toBe('arabic');
    expect(store.getState().settings.phoneticWordTap).toBe(true);
    await fireEvent.press(screen.getByRole('radio', { name: 'Phonétique seule' }));
    expect(store.getState().settings.phoneticDisplay).toBe('phonetic');
    await fireEvent.press(screen.getByRole('radio', { name: 'Aucune' }));
    expect(store.getState().settings.phoneticDisplay).toBe('arabic');
    expect(store.getState().settings.phoneticWordTap).toBe(false);
  });

  it('offers the colour of the hard sounds only while phonetics are shown', async () => {
    const store = await openRows({ phoneticDisplay: 'arabic', phoneticWordTap: false });
    expect(screen.queryByRole('switch', { name: 'Sons à soigner en couleur' })).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: 'Sous chaque verset' }));
    const colours = screen.getByRole('switch', { name: 'Sons à soigner en couleur' });
    expect(colours).toBeChecked();
    await fireEvent.press(colours);
    expect(store.getState().settings.phoneticColours).toBe(false);
  });
});
