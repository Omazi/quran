import { render, screen } from '@testing-library/react-native';

import { StorySunLight, storySunShape, storySuns } from '..';
import { resetDeviceConditions, setDeviceConditions } from '../test-support/environment';

const SIZE = { width: 393, height: 852 };
const hidden = { includeHiddenElements: true };

afterEach(resetDeviceConditions);

describe('StorySunLight, the one light of a sky of the presentation (ui-award K.SKIES, D98)', () => {
  it('stands where the mockup puts the sun of its sky, its halo as wide as that sky asks', async () => {
    setDeviceConditions({ scheme: 'light' });
    await render(<StorySunLight name="dawn" {...SIZE} testID="sun" />);
    const halo = screen.getByTestId('sun-halo', hidden);
    expect(halo.props.cx).toBeCloseTo(storySuns.dawn.x * SIZE.width);
    expect(halo.props.cy).toBeCloseTo(storySuns.dawn.y * SIZE.height);
    expect(halo.props.r).toBeCloseTo(storySunShape.haloReach * storySuns.dawn.halo);
    expect(screen.getByTestId('sun-disc', hidden).props.r).toBe(storySunShape.disc);
  });

  it('keeps off the title in right to left: it moves to the other side', async () => {
    setDeviceConditions({ scheme: 'light', rightToLeft: true });
    await render(<StorySunLight name="dawn" {...SIZE} testID="sun" />);
    expect(screen.getByTestId('sun-halo', hidden).props.cx).toBeCloseTo(
      (1 - storySuns.dawn.x) * SIZE.width,
    );
  });

  it('by night keeps a dim halo and no disc, so that light words stay readable', async () => {
    await render(<StorySunLight name="dawn" {...SIZE} appearance="dark" testID="sun" />);
    expect(screen.getByTestId('sun-halo', hidden).props.opacity).toBe(storySunShape.nightHalo);
    expect(screen.queryByTestId('sun-disc', hidden)).toBeNull();
  });

  it('is decoration: screen readers never reach it, touches go through', async () => {
    await render(<StorySunLight name="morning" {...SIZE} testID="sun" />);
    const sun = screen.getByTestId('sun', hidden);
    expect(sun).toHaveProp('accessibilityElementsHidden', true);
    expect(sun).toHaveProp('pointerEvents', 'none');
  });

  // D122, point 5: the dawn's sun touched the first page's title (French, English and Arabic).
  it('never comes lower than `lowestY`: its disc keeps off the words under it', async () => {
    setDeviceConditions({ scheme: 'light' });
    await render(<StorySunLight name="dawn" {...SIZE} lowestY={480} testID="sun" />);
    expect(screen.getByTestId('sun-disc', hidden).props.cy).toBe(480);
    expect(screen.getByTestId('sun-halo', hidden).props.cy).toBe(480);
  });

  it('stays where the mockup puts it when that is higher than `lowestY`', async () => {
    setDeviceConditions({ scheme: 'light' });
    await render(<StorySunLight name="morning" {...SIZE} lowestY={480} testID="sun" />);
    expect(screen.getByTestId('sun-disc', hidden).props.cy).toBeCloseTo(
      storySuns.morning.y * SIZE.height,
    );
  });
});
