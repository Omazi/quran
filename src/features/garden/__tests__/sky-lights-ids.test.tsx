import { render, screen } from '@testing-library/react-native';
import { View } from 'react-native';

import { SkyLights } from '../sky/sky-lights';
import { skyStateAt } from '../sky/sky-state';

// D137: the home and the profile both draw their sky's light; on the web their gradients are SVG
// elements of one page, found by id: each drawing names its own, or the profile's sun takes the
// home's gradient (drawn elsewhere on the screen) and does not show.
describe('each drawing of the sky’s light names its own gradients', () => {
  it('gives two drawings different ids, each disc filled by its own', async () => {
    await render(
      <View>
        <SkyLights sky={skyStateAt(10)} centre={{ x: 300, y: 100 }} testID="one" />
        <SkyLights sky={skyStateAt(10)} centre={{ x: 60, y: 200 }} testID="two" />
      </View>,
    );
    const hidden = { includeHiddenElements: true };
    const one = JSON.stringify(screen.getByTestId('one-sun', hidden).props.fill);
    const two = JSON.stringify(screen.getByTestId('two-sun', hidden).props.fill);
    expect(one).not.toBe(two);
    expect(JSON.stringify(screen.getByTestId('one-sun-halo', hidden).props.fill)).not.toBe(
      JSON.stringify(screen.getByTestId('two-sun-halo', hidden).props.fill),
    );
  });
});
