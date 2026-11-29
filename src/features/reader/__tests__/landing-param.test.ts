import { parseLandingParam } from '../landing-param';

describe('parseLandingParam: the verse the reader opens on (D56)', () => {
  it('reads a verse of the page opened', () => {
    expect(parseLandingParam('18:10', 294)).toEqual({ surah: 18, verse: 10 });
  });

  it('ignores a verse of another page: the list would never reach it', () => {
    expect(parseLandingParam('18:10', 293)).toBeNull();
  });

  it.each([undefined, '', 'abc', '18', '18:0', '18:111', '115:1'])('ignores %p', (key) => {
    expect(parseLandingParam(key, 294)).toBeNull();
  });
});
