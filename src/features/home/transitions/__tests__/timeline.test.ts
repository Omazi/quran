import {
  HOME_TRANSITIONS,
  arcPoint,
  coverRadius,
  lerpRect,
  pageSolidity,
  returnSolidity,
} from '../timeline';

const BUTTON = { left: 28, top: 672, width: 186, height: 52 };
const SCREEN = { left: 0, top: 0, width: 390, height: 844 };

describe('the page that rises from « Reprendre page N » (maquette-wow toReader)', () => {
  it('starts as the button and ends as the screen', () => {
    expect(lerpRect(BUTTON, SCREEN, 0)).toEqual(BUTTON);
    expect(lerpRect(BUTTON, SCREEN, 1)).toEqual(SCREEN);
  });

  it('is half way at half way', () => {
    const mid = lerpRect(BUTTON, SCREEN, 0.5);
    expect(mid.width).toBeCloseTo((186 + 390) / 2, 5);
    expect(mid.top).toBeCloseTo(336, 5);
  });

  it('is glass first, then turns opaque in its second half (--solid)', () => {
    expect(pageSolidity(0)).toBeCloseTo(0.2, 5);
    expect(pageSolidity(0.5)).toBeCloseTo(0.2, 5);
    expect(pageSolidity(0.75)).toBeCloseTo(0.4, 5);
    expect(pageSolidity(1)).toBeCloseTo(1, 5);
  });

  it('becomes glass again on the way back (fromReader: 1 − 0.72 e)', () => {
    expect(returnSolidity(0)).toBe(1);
    expect(returnSolidity(1)).toBeCloseTo(0.28, 5);
  });

  it('keeps the mockup’s timings', () => {
    expect(HOME_TRANSITIONS.read.openMs).toBe(680);
    expect(HOME_TRANSITIONS.read.openDelayMs).toBe(60);
    expect(HOME_TRANSITIONS.read.closeMs).toBe(520);
    expect(HOME_TRANSITIONS.read.textRise).toEqual({
      distance: 26,
      ms: 620,
      delayMs: 200,
      staggerMs: 50,
    });
  });

  it('refuses a progress outside 0 to 1', () => {
    expect(() => lerpRect(BUTTON, SCREEN, 1.2)).toThrow(RangeError);
    expect(() => pageSolidity(-0.1)).toThrow(RangeError);
  });
});

describe('the rosette that grows out of "Reconnaître" (maquette-wow toListen)', () => {
  const from = { x: 240, y: 700 };
  const to = { x: 195, y: 320 };

  it('leaves the button and lands on its place', () => {
    expect(arcPoint(from, to, 0)).toEqual(from);
    const end = arcPoint(from, to, 1);
    expect(end.x).toBeCloseTo(to.x, 5);
    expect(end.y).toBeCloseTo(to.y, 5);
  });

  it('rises along a gentle arc, 30 points above the straight line at half way', () => {
    const mid = arcPoint(from, to, 0.5);
    expect(mid.y).toBeCloseTo((from.y + to.y) / 2 - HOME_TRANSITIONS.recognize.arc, 5);
  });

  it('opens the listening circle wide enough to cover every corner of the screen', () => {
    const r = coverRadius({ width: 390, height: 844 }, from);
    expect(r).toBeGreaterThanOrEqual(Math.hypot(240, 700));
    expect(r).toBeGreaterThanOrEqual(Math.hypot(390 - 240, 844 - 700));
  });
});
