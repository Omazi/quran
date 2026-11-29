import { render, screen } from '@testing-library/react-native';
import { I18nManager, StyleSheet } from 'react-native';

import { WaterButton, fractionText, isolateLtr, ltrFigure, ltrFiguresRow } from '..';

const DROP = { ios: 'drop.fill', android: 'water_drop' } as const;
const LRI = '⁦';
const PDI = '⁩';

describe('figures in a right-to-left line ("3/5", never "/53")', () => {
  it('isolates a fraction as one left-to-right run', () => {
    expect(fractionText(3, 5)).toBe(`${LRI}3/5${PDI}`);
    expect(isolateLtr('12/604')).toBe(`${LRI}12/604${PDI}`);
  });

  it('keeps a row of figures from mirroring, each text reading left to right', () => {
    expect(ltrFiguresRow).toEqual({ direction: 'ltr' });
    expect(ltrFigure).toEqual({ writingDirection: 'ltr' });
  });

  describe('WaterButton count, in Arabic', () => {
    beforeEach(() => {
      jest.replaceProperty(I18nManager, 'isRTL', true);
    });
    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('is a row that does not mirror, with "3" then "/5" each left to right', async () => {
      await render(
        <WaterButton
          label="اقرأ واسقِ"
          symbol={DROP}
          read={3}
          goal={5}
          accessibilityValue="3 من 5"
          onPress={jest.fn()}
          testID="water"
        />,
      );
      const count = screen.getByTestId('water-count', { includeHiddenElements: true });
      expect(StyleSheet.flatten(count.props.style).direction).toBe('ltr');
      const figures = [
        screen.getByText('3', { includeHiddenElements: true }),
        screen.getByText('/5', { includeHiddenElements: true }),
      ];
      for (const figure of figures) {
        expect(StyleSheet.flatten(figure.props.style).writingDirection).toBe('ltr');
      }
      // The first figure is the numerator: in a row that does not mirror it stands on the left.
      expect(figures[0]).toBe(count.children[0]);
      expect(figures[1]).toBe(count.children[1]);
    });
  });
});
