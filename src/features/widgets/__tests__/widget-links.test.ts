import { homeLink, readerLink, verseLink } from '../widget-links';

describe('the links a widget opens', () => {
  it('the home screen, marked as coming from a widget', () => {
    expect(homeLink()).toBe('quranapp://?source=widget');
  });

  it('the reader on the page to resume', () => {
    expect(readerLink(245)).toBe('quranapp://reader/245?source=widget');
  });

  it('the reader on a verse, at the reading line (D56)', () => {
    expect(verseLink(597, '94:5')).toBe('quranapp://reader/597?verse=94:5&source=widget');
  });

  it('never `from=`: the reader reads it as the verse a recitation follows from', () => {
    expect(readerLink(1)).not.toMatch(/from=/);
    expect(verseLink(1, '1:2')).not.toMatch(/from=/);
  });

  it('refuses a page that does not exist and a verse key that is not one', () => {
    expect(() => readerLink(0)).toThrow(RangeError);
    expect(() => readerLink(605)).toThrow(RangeError);
    expect(() => readerLink(2.5)).toThrow(RangeError);
    expect(() => verseLink(597, 'nope')).toThrow();
  });
});
