/**
 * D159: the flat ground kept under the home garden follows its camera as far as it can be known
 * without looking at each frame. These are the two rules it is made of: when the camera's horizon
 * is the one of the rest (the flat ground may stay), and how long the flat ground's horizon takes
 * to move when the frame moves (as long as the 3D frame itself).
 */
import { DEFAULT_ORBIT } from '../camera-rig';
import { GARDEN_3D } from '../config';
import { groundGlideMs, isHorizonAtRest } from '../ground-follow';

describe('the camera whose horizon is the rest’s', () => {
  it('is the camera at rest', () => {
    expect(isHorizonAtRest(DEFAULT_ORBIT)).toBe(true);
  });

  it('does not depend on the turn: the horizon is behind the island whatever the angle', () => {
    expect(isHorizonAtRest({ ...DEFAULT_ORBIT, azimuth: 2.4 })).toBe(true);
    expect(isHorizonAtRest({ ...DEFAULT_ORBIT, azimuth: -7 })).toBe(true);
  });

  it.each([
    ['tilted', { elevation: DEFAULT_ORBIT.elevation + 0.1 }],
    ['zoomed', { zoom: 1.5 }],
    ['moved along the width', { panX: 0.4 }],
    ['moved along the height', { panY: -0.4 }],
  ])('is not the camera %s', (_name, change) => {
    expect(isHorizonAtRest({ ...DEFAULT_ORBIT, ...change })).toBe(false);
  });

  it('takes a hair of difference for none (the camera settles by an approach)', () => {
    expect(isHorizonAtRest({ ...DEFAULT_ORBIT, zoom: 1 + GARDEN_3D.settle.epsilon / 2 })).toBe(
      true,
    );
  });
});

describe('how long the flat ground’s horizon takes to move', () => {
  const rest = { framing: 'island', isContemplating: false } as const;
  const can = { glides: true, tellsStory: false };

  it('moves at once when nothing that glides changed (a room measured again)', () => {
    expect(groundGlideMs(rest, rest, can)).toBe(0);
  });

  it('glides with the frame when the way the garden rests changes (D111)', () => {
    const close = { framing: 'close', isContemplating: false } as const;
    expect(groundGlideMs(rest, close, can)).toBe(GARDEN_3D.framing.changeMs);
    expect(groundGlideMs(close, rest, can)).toBe(GARDEN_3D.framing.changeMs);
  });

  it('glides to the contemplated frame and back in the times of the garden’s own', () => {
    const contemplated = { framing: 'island', isContemplating: true } as const;
    expect(groundGlideMs(rest, contemplated, can)).toBe(GARDEN_3D.contemplate.toMs);
    expect(groundGlideMs(contemplated, rest, can)).toBe(GARDEN_3D.contemplate.backMs);
  });

  it('never glides when the garden is not seen or motion is reduced', () => {
    const close = { framing: 'close', isContemplating: false } as const;
    expect(groundGlideMs(rest, close, { glides: false, tellsStory: false })).toBe(0);
    expect(groundGlideMs(rest, close, { glides: false, tellsStory: true })).toBe(0);
  });

  it('glides at every move of the frame while the first day is told (D152)', () => {
    expect(groundGlideMs(rest, rest, { glides: true, tellsStory: true })).toBe(
      GARDEN_3D.framing.changeMs,
    );
  });
});
