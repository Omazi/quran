/**
 * The horizon of the drawn lake melts into the haze (D152, the owner's one retouch to the
 * entrance, « adoucir la ligne d'horizon pendant la descente »). The simulator showed a hard white
 * band across the screen during the descent (`ecran-lancement-nuages`, `-arrivee`): the ground
 * started at its top with the sky's foot colour (the cream of the low sky, not the blue at the
 * horizon's height) and a 9-point line at 0.35. The home at rest, whose 3D water melts into the
 * sky, shows a soft glow instead: about 27 levels brighter than the sky at its peak, fading over
 * some 16 points above and below (measured on `ecran-jardin-fr-clair.png`, 402 × 874 points).
 */
import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { entranceLook } from '@/ui';

import { StillLake } from '../still-lake';

const PROPS = {
  width: 402,
  depth: 650,
  far: '#8DBBE0',
  near: '#5E93C4',
  skyLow: '#F8E9D8',
  isWater: true,
} as const;

function styleOf(testID: string) {
  return StyleSheet.flatten(
    screen.getByTestId(testID, { includeHiddenElements: true }).props.style,
  ) as {
    backgroundImage?: string;
    height?: number;
    top?: number;
  };
}

describe('the horizon of the drawn lake (D152)', () => {
  it('lets the sky show through at its top and reaches its far colour over the fade', async () => {
    await render(<StillLake {...PROPS} isNight={false} />);
    const ground = styleOf('still-lake').backgroundImage ?? '';
    // Transparent at the horizon: the sky at that height, not the cream of the sky's foot.
    expect(ground.startsWith(`linear-gradient(180deg, ${PROPS.far}00 0%`)).toBe(true);
    const fadeEnd = ((entranceLook.horizonLine.fade / PROPS.depth) * 100).toFixed(2);
    expect(ground).toContain(`${PROPS.far} ${fadeEnd}%`);
    expect(ground).not.toContain(PROPS.skyLow);
  });

  it('is a soft glow as tall as the home’s, never the hard band of before', async () => {
    await render(<StillLake {...PROPS} isNight={false} />);
    const line = styleOf('still-lake-horizon');
    const { horizonLine } = entranceLook;
    expect(line.height).toBe(2 * horizonLine.fade);
    expect(line.top).toBe(-horizonLine.fade);
    expect(horizonLine.fade).toBeGreaterThanOrEqual(14);
    // At its peak, white over the sky at most this much: 27 levels over a sky at 172 (0.33).
    expect(horizonLine.day).toBeLessThanOrEqual(0.33);
    expect(horizonLine.night).toBeLessThanOrEqual(horizonLine.day);
  });
});
