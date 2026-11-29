import { placeCallout, type CalloutBounds, type CalloutMetrics } from '../callout-placement';

const BOUNDS: CalloutBounds = { left: 16, right: 377, top: 160, bottom: 690 };
const SIZE = { width: 190, height: 48 };
const METRICS: CalloutMetrics = { leader: 32, leaderMin: 12, dotRadius: 6, cornerInset: 12 };

function place(anchor: Parameters<typeof placeCallout>[0]['anchor'], size = SIZE) {
  return placeCallout({ anchor, size, bounds: BOUNDS, metrics: METRICS });
}

describe('placeCallout: the callout of what grows, pinned to its plant (home design B)', () => {
  it('hangs under the plant, centred on it, the leader from the dot to the box', () => {
    const placement = place({ x: 260, y: 480, isInFront: true });
    expect(placement).toEqual({
      kind: 'pinned',
      side: 'below',
      dot: { x: 260, y: 480 },
      box: { x: 165, y: 512, width: 190, height: 48 },
      line: { x: 260, top: 486, bottom: 512 },
    });
  });

  it('flips above the plant when the water button leaves no room below', () => {
    const placement = place({ x: 200, y: 660, isInFront: true });
    expect(placement.kind).toBe('pinned');
    if (placement.kind !== 'pinned') return;
    expect(placement.side).toBe('above');
    expect(placement.box.y + placement.box.height).toBe(660 - METRICS.leader);
    expect(placement.line).toEqual({ x: 200, top: 660 - METRICS.leader, bottom: 654 });
    expect(placement.box.y).toBeGreaterThanOrEqual(BOUNDS.top);
  });

  it('shortens the leader before it gives up, when neither side has the full room', () => {
    const tight: CalloutBounds = { ...BOUNDS, top: 400, bottom: 480 };
    const placement = placeCallout({
      anchor: { x: 200, y: 420, isInFront: true },
      size: SIZE,
      bounds: tight,
      metrics: METRICS,
    });
    expect(placement.kind).toBe('pinned');
    if (placement.kind !== 'pinned') return;
    expect(placement.side).toBe('below');
    expect(placement.box.y).toBe(420 + METRICS.leaderMin);
    expect(placement.box.y + placement.box.height).toBeLessThanOrEqual(480);
  });

  it('slides along the edge, never past it, the leader still landing on the box', () => {
    const nearLeft = place({ x: 40, y: 480, isInFront: true });
    const nearRight = place({ x: 360, y: 480, isInFront: true });
    if (nearLeft.kind !== 'pinned' || nearRight.kind !== 'pinned') throw new Error('pinned');
    expect(nearLeft.box.x).toBe(BOUNDS.left);
    expect(nearRight.box.x + nearRight.box.width).toBe(BOUNDS.right);
    expect(nearLeft.line.x).toBeGreaterThanOrEqual(nearLeft.box.x + METRICS.cornerInset);
    expect(nearRight.line.x).toBeLessThanOrEqual(
      nearRight.box.x + nearRight.box.width - METRICS.cornerInset,
    );
  });

  it('keeps a box wider than the room at the left edge (its text wraps first)', () => {
    const placement = place({ x: 200, y: 480, isInFront: true }, { width: 400, height: 60 });
    if (placement.kind !== 'pinned') throw new Error('pinned');
    expect(placement.box.x).toBe(BOUNDS.left);
  });

  it.each([
    ['under the header', { x: 200, y: 150 }],
    ['behind the water button', { x: 200, y: 700 }],
    ['past the left edge', { x: 20, y: 480 }],
    ['past the right edge', { x: 370, y: 480 }],
    ['off the screen', { x: -80, y: 480 }],
  ])('hides when the plant is %s', (_where, point) => {
    expect(place({ ...point, isInFront: true })).toEqual({ kind: 'hidden' });
  });

  it('hides when the plant lies behind the camera', () => {
    expect(place({ x: 200, y: 480, isInFront: false })).toEqual({ kind: 'hidden' });
  });

  it('hides when the box fits on neither side, even with the shortest leader', () => {
    const placement = placeCallout({
      anchor: { x: 200, y: 430, isInFront: true },
      size: SIZE,
      bounds: { ...BOUNDS, top: 400, bottom: 460 },
      metrics: METRICS,
    });
    expect(placement).toEqual({ kind: 'hidden' });
  });

  it('rests above the actions, centred, with no leader, while no camera tells where the plant is', () => {
    expect(place(null)).toEqual({
      kind: 'resting',
      box: { x: (16 + 377) / 2 - 95, y: 690 - 48, width: 190, height: 48 },
    });
  });

  it('places the same in Arabic: the leader points at the plant, which is not mirrored', () => {
    // right-to-left.md › Controls: what points to an onscreen area keeps its direction. The
    // function takes no writing direction: the garden is drawn the same in both.
    expect(placeCallout.length).toBe(1);
  });

  it('refuses a callout without a size', () => {
    expect(() => place({ x: 200, y: 480, isInFront: true }, { width: 0, height: 48 })).toThrow(
      RangeError,
    );
  });
});
