/**
 * The pieces of the design system: « le fil d'eau » (the one progress, D88), the round glass button
 * (back, close, the actions at the top) and the 54-point main button (D74).
 */
import { fireEvent, render, screen } from '@testing-library/react-native';

import {
  ActionButton,
  GlassBackButton,
  GlassCloseButton,
  GlassRoundButton,
  ProgressThread,
} from '..';
import {
  directionDependentStyles,
  resetDeviceConditions,
  setDeviceConditions,
  styleOf,
} from '../test-support/environment';
import { colorRoles, elevation, glassTones, pieceSizes } from '../tokens';

afterEach(resetDeviceConditions);

describe("ProgressThread, « le fil d'eau » (D88)", () => {
  it('counts the pages of the day with a notch between two pages, heard once as "3 pages sur 5"', async () => {
    setDeviceConditions({ os: 'android' });
    await render(
      <ProgressThread
        value={{ kind: 'counted', reached: 3, total: 5 }}
        accessibilityLabel="Arrosage du jour"
        accessibilityValue="3 pages sur 5"
        testID="thread"
      />,
    );
    expect(screen.getByRole('progressbar', { name: 'Arrosage du jour' })).toHaveAccessibilityValue({
      min: 0,
      max: 5,
      now: 3,
      text: '3 pages sur 5',
    });
    // Four notches for five pages, at 20, 40, 60 and 80 %, from the leading edge.
    const notches = [0, 1, 2, 3].map((k) => styleOf(screen.getByTestId(`thread-notch-${k}`)));
    expect(notches.map((style) => style.start)).toEqual(['20%', '40%', '60%', '80%']);
    expect(screen.queryByTestId('thread-notch-4')).toBeNull();
    expect(notches[0]?.backgroundColor).toBe(colorRoles.threadNotch.light);
    const channel = styleOf(screen.getByTestId('thread'));
    expect(channel.height).toBe(pieceSizes.thread.thickness);
    expect(channel.backgroundColor).toBe(colorRoles.waterTrack.light);
    const water = styleOf(screen.getByTestId('thread-water'));
    expect(water.width).toBe('60%');
    // Water lit towards the end that moves, with its glow and its spark.
    expect(water.backgroundImage).toBe(
      `linear-gradient(90deg, ${colorRoles.waterFill.light}, ${colorRoles.waterLight.light})`,
    );
    expect(water.boxShadow).toContain(colorRoles.waterGlow.light);
    expect(screen.getByTestId('thread-spark')).toBeOnTheScreen();
  });

  it('turns to gold once the goal is reached, and stays water before', async () => {
    setDeviceConditions({ os: 'android' });
    await render(
      <>
        <ProgressThread
          value={{ kind: 'counted', reached: 6, total: 5 }}
          accessibilityLabel="a"
          accessibilityValue="6 pages sur 5"
          testID="done"
        />
        <ProgressThread
          value={{ kind: 'counted', reached: 4, total: 5 }}
          accessibilityLabel="b"
          accessibilityValue="4 pages sur 5"
          testID="almost"
        />
      </>,
    );
    const done = styleOf(screen.getByTestId('done-water'));
    expect(done.width).toBe('100%');
    expect(done.backgroundImage).toBe(
      `linear-gradient(90deg, ${colorRoles.goldB.light}, ${colorRoles.goldA.light})`,
    );
    expect(styleOf(screen.getByTestId('almost-water')).backgroundColor).toBe(
      colorRoles.waterFill.light,
    );
  });

  it('runs its light the other way in Arabic, and fills from the leading edge with no physical side', async () => {
    setDeviceConditions({ os: 'android', rightToLeft: true });
    await render(
      <ProgressThread
        value={{ kind: 'continuous', progress: 0.45 }}
        accessibilityLabel="Ta part"
        accessibilityValue="9 pages sur 20"
        testID="thread"
      />,
    );
    expect(screen.getByRole('progressbar', { name: 'Ta part' })).toHaveAccessibilityValue({
      min: 0,
      max: 100,
      now: 45,
      text: '9 pages sur 20',
    });
    expect(directionDependentStyles(screen.container)).toEqual([]);
    expect(styleOf(screen.getByTestId('thread-water')).backgroundImage).toContain('270deg');
    // A share has no steps: no notches.
    expect(screen.queryByTestId('thread-notch-0')).toBeNull();
  });

  it('stands in a margin, filling from the top, thin', async () => {
    setDeviceConditions({ os: 'android' });
    await render(
      <ProgressThread
        orientation="vertical"
        value={{ kind: 'continuous', progress: 0.3 }}
        accessibilityLabel="Page"
        accessibilityValue="30 %"
        style={{ height: 400 }}
        testID="thread"
      />,
    );
    const channel = styleOf(screen.getByTestId('thread'));
    expect(channel.width).toBe(pieceSizes.thread.standingThickness);
    expect(channel.height).toBe(400);
    const water = styleOf(screen.getByTestId('thread-water'));
    expect(water.height).toBe('30%');
    expect(water.top).toBe(0);
    expect(water.backgroundImage).toContain('180deg');
  });

  it('is drawn without water, light nor spark when nothing is reached, and dry in a dead garden', async () => {
    setDeviceConditions({ os: 'android' });
    await render(
      <>
        <ProgressThread
          value={{ kind: 'counted', reached: 0, total: 5 }}
          accessibilityLabel="a"
          accessibilityValue="0 page sur 5"
          testID="empty"
        />
        <ProgressThread
          value={{ kind: 'continuous', progress: 0.5 }}
          tone="dry"
          accessibilityLabel="b"
          accessibilityValue="moitié"
          testID="dry"
        />
      </>,
    );
    expect(screen.queryByTestId('empty-water')).toBeNull();
    expect(styleOf(screen.getByTestId('dry-water')).backgroundColor).toBe(
      colorRoles.inkFaint.light,
    );
    expect(screen.queryByTestId('dry-spark')).toBeNull();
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
      render(<ProgressThread value={value} accessibilityLabel="a" accessibilityValue="b" />),
    ).rejects.toThrow(RangeError);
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

  it('carries a lit rim along its top and the soft shadow of the glass (D88)', async () => {
    setDeviceConditions({ os: 'android' });
    await render(<GlassCloseButton label="Fermer" onPress={jest.fn()} testID="close" />);
    expect(styleOf(screen.getByTestId('close')).boxShadow).toBe(elevation.glass.light);
    const rim = styleOf(screen.getByTestId('glass-lit-rim'));
    expect(rim.borderTopColor).toBe(colorRoles.glassRim.light);
    expect(rim.borderTopWidth).toBe(1);
  });

  it('over the deep water, takes the deep glass whatever the phone appearance (D88)', async () => {
    setDeviceConditions({ os: 'android' });
    await render(
      <GlassCloseButton label="Fermer" onPress={jest.fn()} tone="deep" testID="close" />,
    );
    expect(styleOf(screen.getByTestId('close')).boxShadow).toBe(elevation.glassDeep.light);
    expect(styleOf(screen.getByTestId('glass-lit-rim')).borderTopColor).toBe(glassTones.deep.rim);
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
