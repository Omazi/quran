import { indicatorShare, pageSlide, pinnedPosition, swipeHintNudge } from '../paging';

describe('the horizontal pages of the first launch (MOTION-SPEC.md §4)', () => {
  it('slides a page by the whole width with the finger, the next one from the right', () => {
    // On its page, in place and opaque.
    expect(pageSlide(3, 3, 390, false, false)).toEqual({ translateX: 0, opacity: 1 });
    // The finger has brought the next page halfway: this one is half a width to the left.
    expect(pageSlide(3.5, 3, 390, false, false).translateX).toBeCloseTo(-195);
    // The next page comes from the right.
    expect(pageSlide(3.5, 4, 390, false, false).translateX).toBeCloseTo(195);
    // Opacity 1 − 1.1 × distance, never below 0.
    expect(pageSlide(3.5, 3, 390, false, false).opacity).toBeCloseTo(0.45);
    expect(pageSlide(4, 3, 390, false, false).opacity).toBe(0);
  });

  it('mirrors the direction in a right-to-left interface: the next page comes from the left', () => {
    expect(pageSlide(3.5, 4, 390, true, false).translateX).toBeCloseTo(-195);
    expect(pageSlide(3.5, 3, 390, true, false).translateX).toBeCloseTo(195);
  });

  it('only crossfades with reduce motion', () => {
    const look = pageSlide(3.5, 3, 390, false, true);
    expect(look.translateX).toBe(0);
    expect(look.opacity).toBeCloseTo(0.45);
  });

  it('holds a page’s own demonstration on its page while it slides', () => {
    expect(pinnedPosition(3.4, 3)).toBe(3);
    expect(pinnedPosition(2.2, 3)).toBe(3);
    expect(pinnedPosition(1.5, 3)).toBe(1.5);
  });

  it('fills the line of water up to the page shown, following the finger between two (D98)', () => {
    // The first page is the first step of eleven, the last fills the line.
    expect(indicatorShare(0, 11)).toBeCloseTo(1 / 11);
    expect(indicatorShare(10, 11)).toBe(1);
    // 40 % of the way from page 5 to page 6.
    expect(indicatorShare(4.4, 11)).toBeCloseTo(5.4 / 11);
    // The rubber band past either end does not empty or overfill it.
    expect(indicatorShare(-0.3, 11)).toBeCloseTo(1 / 11);
    expect(indicatorShare(10.3, 11)).toBe(1);
  });

  it('nudges the swipe hint towards where the page goes, mirrored in right to left', () => {
    expect(swipeHintNudge(0, false)).toBe(0);
    expect(swipeHintNudge(0.5, false)).toBeCloseTo(-6);
    expect(swipeHintNudge(1, false)).toBeCloseTo(0);
    expect(swipeHintNudge(0.5, true)).toBeCloseTo(6);
  });
});
