import { render, screen } from '@testing-library/react-native';

import { ReciterSeal, starPolygonPath } from '../components/reciter-seal';

const moves = (path: string) => (path.match(/M/g) ?? []).length;
const corners = (path: string) => (path.match(/[ML]/g) ?? []).length;

describe('the seal of a reciter (D103)', () => {
  it('draws a star {n/m} in one line from point to point', () => {
    const star = starPolygonPath(8, 3, 37);
    expect(moves(star)).toBe(1);
    expect(corners(star)).toBe(8);
  });

  it('draws as many closed lines as n and m share a divisor ({8/2}: two squares)', () => {
    const star = starPolygonPath(8, 2, 37);
    expect(moves(star)).toBe(2);
    expect(corners(star)).toBe(8);
  });

  it('refuses what is not a star', () => {
    expect(() => starPolygonPath(4, 1, 37)).toThrow(RangeError);
    expect(() => starPolygonPath(8, 1.5, 37)).toThrow(RangeError);
  });

  it('is hidden from screen readers: the name beside it says who it is', async () => {
    await render(<ReciterSeal points={10} step={4} size={46} testID="seal" />);
    expect(screen.getByTestId('seal', { includeHiddenElements: true })).toHaveProp(
      'accessibilityElementsHidden',
      true,
    );
  });
});
