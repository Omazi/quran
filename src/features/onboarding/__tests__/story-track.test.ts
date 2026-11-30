import { ONBOARDING_PAGES, STORY_PAGES } from '../pages';
import { storyPositionAt, storyStops } from '../story-track';

const STOPS = storyStops(ONBOARDING_PAGES);

describe('the eleven pages walk the story of sixteen (v3, D58, D81)', () => {
  it('rests each page on its state of the story: bare earth, hizb 20, 60, 14 days, revival…', () => {
    expect(STOPS).toEqual([0, 2, 5, 9, 10, 11, 12, 13, 13, 13, 14]);
    expect(ONBOARDING_PAGES).toHaveLength(11);
    expect(STORY_PAGES).toHaveLength(16);
  });

  it('walks every state in between while the finger turns the page', () => {
    // Page 2 to 3: hizb 30 and 40 on the way to 60.
    expect(storyPositionAt(1, STOPS)).toBe(2);
    expect(storyPositionAt(1 + 1 / 3, STOPS)).toBeCloseTo(3, 5);
    expect(storyPositionAt(1 + 2 / 3, STOPS)).toBeCloseTo(4, 5);
    expect(storyPositionAt(2, STOPS)).toBe(5);
    // Page 3 to 4, the drought in one page (D81): 3, 6 and 10 days on the way to 14.
    expect(storyPositionAt(2.25, STOPS)).toBeCloseTo(6, 5);
    expect(storyPositionAt(2.5, STOPS)).toBeCloseTo(7, 5);
    expect(storyPositionAt(2.75, STOPS)).toBeCloseTo(8, 5);
    expect(storyPositionAt(3, STOPS)).toBe(9);
  });

  it('turns one page of the story per page after the revival, as before', () => {
    expect(storyPositionAt(5.25, STOPS)).toBeCloseTo(11.25, 5);
    expect(storyPositionAt(10, STOPS)).toBe(14);
  });

  it('keeps the friends’ stage under « Lire pour un défunt » and « Tu lis l’arabe ? », which hide it', () => {
    expect(storyPositionAt(7.5, STOPS)).toBe(13);
    expect(storyPositionAt(8, STOPS)).toBe(13);
    expect(storyPositionAt(8.5, STOPS)).toBe(13);
    expect(storyPositionAt(9, STOPS)).toBe(13);
  });

  it('follows the rubber band past either end, at the pace of one page', () => {
    expect(storyPositionAt(-0.1, STOPS)).toBeCloseTo(-0.1, 5);
    expect(storyPositionAt(10.1, STOPS)).toBeCloseTo(14.1, 5);
  });

  it('goes backwards with the finger: the same place for the same position', () => {
    expect(storyPositionAt(2.5, STOPS)).toBe(storyPositionAt(2.5, STOPS));
    expect(storyPositionAt(2.4, STOPS)).toBeLessThan(storyPositionAt(2.5, STOPS));
  });
});
