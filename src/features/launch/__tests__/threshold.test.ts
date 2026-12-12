/**
 * The threshold after « Créer mon jardin » (D113) plays nothing since D149: the introduction ends on
 * the home itself, so the garden is put in place at once.
 */
import { askThreshold } from '../launch-session';

describe('the threshold', () => {
  it('puts the garden in place at once, wherever the button was', () => {
    const onCovered = jest.fn();
    askThreshold({ from: { x: 200, y: 700 }, onCovered });
    expect(onCovered).toHaveBeenCalledTimes(1);
  });
});
