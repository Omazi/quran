import { fireEvent, render, screen } from '@testing-library/react-native';

import { WaterButton, waterLevel } from '..';
import { contrastRatio } from '../test-support/contrast';
import { touchTargetHeight } from '../test-support/environment';
import { contrastThresholds, layout, palette } from '../tokens';

const DROP = { ios: 'drop.fill', android: 'water_drop' } as const;

describe('waterLevel (how much of "Lire et arroser" the day’s water fills, v3)', () => {
  it('is the share of the day’s goal read, never more than full', () => {
    expect(waterLevel(0, 8)).toBe(0);
    expect(waterLevel(5, 8)).toBe(0.625);
    expect(waterLevel(8, 8)).toBe(1);
    expect(waterLevel(12, 8)).toBe(1);
  });

  it('a goal of nothing is a full day', () => {
    expect(waterLevel(0, 0)).toBe(1);
  });

  it('refuses what is not a count', () => {
    expect(() => waterLevel(-1, 8)).toThrow(RangeError);
    expect(() => waterLevel(1, Number.NaN)).toThrow(RangeError);
  });
});

describe('WaterButton', () => {
  it('is one button named by what it does, the day’s count as its value', async () => {
    const onPress = jest.fn();
    await render(
      <WaterButton
        label="Lire et arroser"
        symbol={DROP}
        read={5}
        goal={8}
        accessibilityValue="Aujourd’hui : 5 pages sur 8"
        onPress={onPress}
        testID="water"
      />,
    );
    const button = screen.getByRole('button', { name: 'Lire et arroser' });
    expect(button).toHaveProp('accessibilityValue', { text: 'Aujourd’hui : 5 pages sur 8' });
    // The count is written on the button, so the level is never the only carrier.
    expect(button).toHaveTextContent(/5\/8$/);
    expect(touchTargetHeight(button)).toBeGreaterThanOrEqual(layout.touchTarget);
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('keeps its white words readable on the dry part and on the water, day and night', () => {
    for (const appearance of ['light', 'dark'] as const) {
      for (const surface of [
        palette.actionDry,
        palette.actionWater,
        palette.actionWaterTop,
        palette.actionWaterDeep,
      ]) {
        expect(
          contrastRatio(palette.onAction[appearance], surface[appearance]),
        ).toBeGreaterThanOrEqual(contrastThresholds.text);
      }
    }
  });
});
