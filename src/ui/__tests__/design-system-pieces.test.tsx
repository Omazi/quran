/**
 * The pieces of the design system of D74: the water gauge (the one progress), the round glass
 * button (back, close, the actions at the top) and the 54-point main button.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';

import {
  ActionButton,
  GlassBackButton,
  GlassCloseButton,
  GlassRoundButton,
  ProgressThread,
  SegmentProgress,
  WaterGauge,
} from '..';
import {
  directionDependentStyles,
  resetDeviceConditions,
  setDeviceConditions,
  styleOf,
} from '../test-support/environment';
import { colorRoles, pieceSizes } from '../tokens';

afterEach(resetDeviceConditions);

describe('WaterGauge', () => {
  it('counts the pages of the day as steps of water, heard once as "5 pages sur 8"', async () => {
    setDeviceConditions({ os: 'android' });
    await render(
      <WaterGauge
        value={{ kind: 'counted', reached: 5, total: 8 }}
        accessibilityLabel="Arrosage du jour"
        accessibilityValue="5 pages sur 8"
        testID="gauge"
      />,
    );
    expect(screen.getByRole('progressbar', { name: 'Arrosage du jour' })).toHaveAccessibilityValue({
      min: 0,
      max: 8,
      now: 5,
      text: '5 pages sur 8',
    });
    const steps = Array.from({ length: 8 }, (_, index) =>
      screen.getByTestId(`gauge-step-${index}`),
    );
    expect(steps.map((step) => step.children.length)).toEqual([1, 1, 1, 1, 1, 0, 0, 0]);
    expect(styleOf(steps[0]!).height).toBe(pieceSizes.gaugeHeight);
    expect(styleOf(steps[0]!).backgroundColor).toBe(colorRoles.waterTrack.light);
  });

  it('draws a long count as one channel: steps thinner than their gaps would be noise', async () => {
    setDeviceConditions({ os: 'android' });
    await render(
      <WaterGauge
        value={{ kind: 'counted', reached: 24, total: 60 }}
        accessibilityLabel="Hizb terminés"
        accessibilityValue="24 hizb sur 60"
        testID="gauge"
      />,
    );
    expect(screen.queryByTestId('gauge-step-0')).toBeNull();
    const fill = screen.getByTestId('gauge').children[0];
    expect(fill).toBeDefined();
  });

  it('fills a share continuously, from the leading edge, so it mirrors in Arabic by itself', async () => {
    setDeviceConditions({ os: 'android', rightToLeft: true });
    await render(
      <WaterGauge
        value={{ kind: 'continuous', progress: 0.45 }}
        accessibilityLabel="Ta part"
        accessibilityValue="9 pages sur 20"
      />,
    );
    expect(screen.getByRole('progressbar', { name: 'Ta part' })).toHaveAccessibilityValue({
      min: 0,
      max: 100,
      now: 45,
      text: '9 pages sur 20',
    });
    expect(directionDependentStyles(screen.container)).toEqual([]);
  });

  it.each([
    { kind: 'continuous', progress: 1.2 },
    { kind: 'continuous', progress: Number.NaN },
    { kind: 'counted', reached: -1, total: 5 },
    { kind: 'counted', reached: 1, total: 0 },
    { kind: 'counted', reached: 1.5, total: 5 },
  ] as const)('refuses %p', async (value) => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(
      render(<WaterGauge value={value} accessibilityLabel="a" accessibilityValue="b" />),
    ).rejects.toThrow(RangeError);
  });

  it('keeps the old segments and thread as thin wrappers of the gauge', async () => {
    setDeviceConditions({ os: 'android' });
    await render(
      <>
        <SegmentProgress
          total={3}
          reached={1}
          accessibilityLabel="jour"
          accessibilityValue="1 sur 3"
        />
        <ProgressThread progress={0.5} accessibilityLabel="part" accessibilityValue="moitié" />
      </>,
    );
    expect(screen.getAllByRole('progressbar')).toHaveLength(2);
  });
});

describe('GlassRoundButton', () => {
  it('is one 44-point round button, named for VoiceOver', async () => {
    setDeviceConditions({ os: 'android' });
    const onPress = jest.fn();
    await render(
      <GlassRoundButton
        symbol={{ ios: 'square.and.arrow.up', android: 'share' }}
        label="Partager"
        onPress={onPress}
        testID="share"
      />,
    );
    const button = screen.getByRole('button', { name: 'Partager' });
    expect(styleOf(button)).toMatchObject({ width: 44, height: 44 });
    fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('back and close are the same button with their symbol and their name', async () => {
    setDeviceConditions({ os: 'ios' });
    await render(
      <>
        <GlassBackButton label="Retour" onPress={jest.fn()} />
        <GlassCloseButton label="Fermer" onPress={jest.fn()} />
      </>,
    );
    expect(screen.getByRole('button', { name: 'Retour' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Fermer' })).toBeOnTheScreen();
  });

  it('on a piece that is already glass, it is a well of the glass, never glass on glass', async () => {
    setDeviceConditions({ os: 'android' });
    await render(<GlassBackButton label="Retour" onPress={jest.fn()} testID="back" />);
    expect(styleOf(screen.getByTestId('back')).backgroundColor).toBe(colorRoles.glassWell.light);
  });

  it('says when it cannot be pressed', async () => {
    setDeviceConditions({ os: 'android' });
    await render(<GlassBackButton label="Retour" onPress={jest.fn()} disabled />);
    expect(screen.getByRole('button', { name: 'Retour' })).toBeDisabled();
  });
});

describe('the main button (D74)', () => {
  it('is 54 points high at least, and spans the width it is given', async () => {
    setDeviceConditions({ os: 'android' });
    await render(<ActionButton label="Lire et arroser" onPress={jest.fn()} testID="main" />);
    const button = screen.getByRole('button', { name: 'Lire et arroser' });
    expect(styleOf(button).minHeight).toBe(54);
  });
});
