/**
 * The veils of the colour audit (D106; /home/claude/gen/audit-az/plan.md, lot 2): what scrolls
 * dies out before it passes under a floating bar (audit 27 and 75), and a dark sky melts into the
 * page over 150 points instead of a band of 50 (audit 22 and 59).
 */
import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { EdgeVeil, Screen, SkyGradient } from '..';
import { resetDeviceConditions, setDeviceConditions, styleOf } from '../test-support/environment';
import { edgeVeils, palette, skyFadeLength } from '../tokens';

afterEach(resetDeviceConditions);

describe('EdgeVeil', () => {
  it('takes the audit mockup: 132 points under the tab bar, the ground solid from 62 %', async () => {
    setDeviceConditions();
    await render(<EdgeVeil bar="tabBar" color="#F4F0E6" testID="veil" />);
    const veil = screen.getByTestId('veil', { includeHiddenElements: true });
    expect(edgeVeils.tabBar).toEqual({ height: 132, solidFrom: 0.62 });
    expect(styleOf(veil)).toMatchObject({ position: 'absolute', bottom: 0, height: 132 });
    expect(styleOf(veil).backgroundImage).toBe(
      'linear-gradient(180deg, rgba(244, 240, 230, 0) 0%, rgba(244, 240, 230, 1) 62%)',
    );
  });

  it('takes 150 points under the reader bar, the paper solid from 58 %', async () => {
    setDeviceConditions();
    await render(<EdgeVeil bar="readerBar" color="#F6F0E1" testID="veil" />);
    const veil = screen.getByTestId('veil', { includeHiddenElements: true });
    expect(styleOf(veil).height).toBe(150);
    expect(styleOf(veil).backgroundImage).toContain('58%');
  });

  it('lets touches through and is not there for VoiceOver', async () => {
    setDeviceConditions();
    await render(<EdgeVeil bar="tabBar" color="#F4F0E6" testID="veil" />);
    expect(screen.queryByTestId('veil')).toBeNull();
    const veil = screen.getByTestId('veil', { includeHiddenElements: true });
    expect(veil).toHaveProp('pointerEvents', 'none');
    expect(veil).toHaveProp('accessibilityElementsHidden', true);
  });
});

describe('Screen under the tab bar', () => {
  it.each(['light', 'dark'] as const)(
    'lays the veil of its own ground over the bottom of a tab (%s)',
    async (scheme) => {
      setDeviceConditions({ scheme, os: 'android' });
      await render(
        <Screen background="canvas" isUnderTabBar testID="screen">
          <Text>Coran</Text>
        </Screen>,
      );
      const veil = screen.getByTestId('screen-tab-veil', { includeHiddenElements: true });
      const [red, green, blue] = [1, 3, 5].map((at) =>
        parseInt(palette.canvas[scheme].slice(at, at + 2), 16),
      );
      expect(styleOf(veil).backgroundImage).toContain(`rgba(${red}, ${green}, ${blue}, 1)`);
    },
  );

  it('draws no veil on a screen that is not a tab', async () => {
    setDeviceConditions();
    await render(
      <Screen background="canvas" testID="screen">
        <Text>Réglages</Text>
      </Screen>,
    );
    expect(screen.queryByTestId('screen-tab-veil', { includeHiddenElements: true })).toBeNull();
  });
});

describe('SkyGradient that melts into the page', () => {
  it('fades its low sky into the page over 150 points', async () => {
    setDeviceConditions();
    await render(
      <SkyGradient
        top="#1C2350"
        mid="#463D72"
        low="#887A85"
        bottom="#887A85"
        fadeInto="#171512"
        testID="sky"
      />,
    );
    expect(skyFadeLength).toBe(150);
    const fade = screen.getByTestId('sky-fade', { includeHiddenElements: true });
    expect(styleOf(fade)).toMatchObject({ position: 'absolute', bottom: 0, height: 150 });
    expect(styleOf(fade).backgroundImage).toBe(
      'linear-gradient(180deg, rgba(23, 21, 18, 0) 0%, rgba(23, 21, 18, 1) 100%)',
    );
  });

  it('draws no fade unless asked', async () => {
    setDeviceConditions();
    await render(
      <SkyGradient top="#1C2350" mid="#463D72" low="#887A85" bottom="#F4F0E6" testID="sky" />,
    );
    expect(screen.queryByTestId('sky-fade', { includeHiddenElements: true })).toBeNull();
  });
});
