/**
 * D122, point 9: once the end of a finished hizb's plant plays (the camera goes to the
 * pomegranate, the drop falls on it), its word said « Une goutte pour le parterre », the element
 * to come. The drop's word names the element it falls on.
 */
import { dropWordKind } from '../drop-word';

describe('the word of the drop names what it falls on (D122)', () => {
  it('names the element that grows, page after page', () => {
    expect(dropWordKind({ moment: 'page', growing: 'bed', finished: 'pomegranate' })).toBe('bed');
  });

  it('names the element just finished when the moment is a finished hizb', () => {
    expect(dropWordKind({ moment: 'hizb-done', growing: 'bed', finished: 'pomegranate' })).toBe(
      'pomegranate',
    );
  });

  it('falls back on what grows when nothing is known to be finished', () => {
    expect(dropWordKind({ moment: 'hizb-done', growing: 'bed', finished: null })).toBe('bed');
    expect(dropWordKind({ moment: null, growing: null, finished: null })).toBeNull();
  });
});
