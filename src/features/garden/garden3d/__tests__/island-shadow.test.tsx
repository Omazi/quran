/**
 * D150: the still picture's earth gets the soft shadow the 3D earth has in front of the island,
 * so that the 3D garden fading over it changes nothing. Never on the lake (the green garden of
 * the home on its water is drawn as before).
 */
import { render, screen } from '@testing-library/react-native';

import { entranceLook } from '@/ui';

import { IslandShadow, islandShadowOf } from '../still-lake';

const box = { left: -90, top: 200, width: 572, height: 399 };

describe('the island’s shadow under the still picture', () => {
  it('lies in front of the island, centred on its axis, as wide as a share of its box', () => {
    const shadow = islandShadowOf(box);
    const { centreY, halfWidth, halfHeight } = entranceLook.islandShadow;
    expect(shadow.cx).toBeCloseTo(box.left + box.width / 2);
    expect(shadow.cy).toBeCloseTo(box.top + box.height * centreY);
    expect(shadow.rx).toBeCloseTo(box.width * halfWidth);
    expect(shadow.ry).toBeCloseTo(box.height * halfHeight);
  });

  it('is drawn on an earth, never on the lake', async () => {
    await render(<IslandShadow picture={box} width={393} height={852} isWater={false} />);
    expect(screen.getByTestId('still-island-shadow', { includeHiddenElements: true })).toBeTruthy();
    await render(<IslandShadow picture={box} width={393} height={852} isWater />);
    expect(screen.queryByTestId('still-island-shadow', { includeHiddenElements: true })).toBeNull();
  });
});
