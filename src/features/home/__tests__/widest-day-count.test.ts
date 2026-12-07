/**
 * The counts the day can reasonably write (D128): one per plural form of the language, with the
 * most digits that form takes under 100 pages, the widest digits of the dock's face first. The
 * dock takes its place from them, not from the count of the moment, so that the count does not
 * jump above the button as it grows (« 1 page sur 5 », then « 2 pages sur 5 »).
 */
import { widestDayCounts } from '../widest-day-count';

describe('the widest counts a day can write', () => {
  it('in French: the singular (0 is wider than 1 in the dock’s face) and a plural of two digits', () => {
    expect(widestDayCounts('fr')).toEqual([0, 40]);
  });

  it('in English: the singular and a plural of two digits', () => {
    expect(widestDayCounts('en')).toEqual([1, 40]);
  });

  it('in Arabic: every form a day under 100 pages takes, « صفحة واحدة » and « 10 صفحات » included', () => {
    expect(widestDayCounts('ar')).toEqual([0, 1, 2, 10, 40]);
  });

  it('never a count of three digits: one is still possible, and may move the count above, once', () => {
    for (const language of ['fr', 'en', 'ar']) {
      expect(Math.max(...widestDayCounts(language))).toBeLessThan(100);
    }
  });
});
