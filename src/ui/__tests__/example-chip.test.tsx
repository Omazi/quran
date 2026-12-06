/**
 * « Exemple », the one mark of what is invented (D119): the same capsule wherever an example is
 * shown. On a sky, the white capsule of the friend's card; on a card, the inset of the card, as
 * the validated mockup `decouverte-proches` draws it beside « Famille, cette semaine ».
 */
import { render, screen } from '@testing-library/react-native';

import { ExampleChip } from '..';
import { resetDeviceConditions, setDeviceConditions, styleOf } from '../test-support/environment';
import { colorRoles, decorColors, radius } from '../tokens';

afterEach(resetDeviceConditions);

describe('ExampleChip', () => {
  it('writes its word in a capsule, white on a sky', async () => {
    setDeviceConditions({ os: 'android', scheme: 'light' });
    await render(<ExampleChip label="Exemple" testID="chip" />);
    expect(screen.getByText('Exemple')).toBeOnTheScreen();
    const chip = styleOf(screen.getByTestId('chip'));
    expect(chip.backgroundColor).toBe(decorColors.exampleChip.light);
    expect(chip.borderRadius).toBe(radius.full);
  });

  it('takes the inset of a card when it sits on a card, by night too', async () => {
    setDeviceConditions({ os: 'android', scheme: 'dark' });
    await render(<ExampleChip label="Example" ground="card" testID="chip" />);
    expect(styleOf(screen.getByTestId('chip')).backgroundColor).toBe(colorRoles.inset.dark);
  });
});
