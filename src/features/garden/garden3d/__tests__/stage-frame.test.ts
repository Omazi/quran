import { FIRST_BED_HIZB, FIRST_PLANT_HIZB, hasPlant } from '@/domain/garden';

import { baseFrame, DEFAULT_ORBIT, frustumOf, isStageAnchor, type Orbit } from '../camera-rig';
import { GARDEN_3D } from '../config';
import {
  freeZoneOf,
  homeFramingFor,
  ISLAND_CORNERS,
  islandExtent,
  islandScreenBox,
  stageFrameFor,
  stagePictureRect,
} from '../stage-frame';

const BOX_ASPECT = 1170 / 816;
const MARGIN = GARDEN_3D.island.margin;

/**
 * The approved mockup's phone (« l'île entière », 30 November 2026, render 04_4.1, 393 × 852):
 * the header (title and friend line) ends at 154, the « Aujourd'hui » block starts at 636.
 */
const PHONE = { view: { width: 393, height: 852 }, room: { top: 154, bottom: 636 } };

describe('freeZoneOf: where the island may be (rapport, chapitre 4, point 2)', () => {
  it('is the screen width less 16 a side, the room less 16 above and below', () => {
    expect(freeZoneOf(PHONE.view, PHONE.room)).toEqual({
      left: MARGIN,
      right: 393 - MARGIN,
      top: 154 + MARGIN,
      bottom: 636 - MARGIN,
    });
  });

  it('is the whole view less its margins while the room is not measured', () => {
    expect(freeZoneOf({ width: 375, height: 667 }, null)).toEqual({
      left: MARGIN,
      right: 375 - MARGIN,
      top: MARGIN,
      bottom: 667 - MARGIN,
    });
  });
});

describe('islandExtent: the island seen by the camera, over a whole turn (point 1, point 5)', () => {
  it('is as wide as the plot’s diagonal and holds the slab and the tallest tree', () => {
    const extent = islandExtent(GARDEN_3D.picture.elevation);
    const { half, bottom, top } = GARDEN_3D.island;
    const diagonal = half * Math.SQRT2;
    expect(extent.right - extent.left).toBeCloseTo(2 * diagonal, 3);
    const elevation = GARDEN_3D.picture.elevation;
    const height = 2 * diagonal * Math.sin(elevation) + (top - bottom) * Math.cos(elevation);
    expect(extent.top - extent.bottom).toBeCloseTo(height, 3);
  });

  it('is never smaller than the island at any angle of the turn', () => {
    const elevation = GARDEN_3D.picture.elevation;
    const extent = islandExtent(elevation);
    const view = PHONE.view;
    const frame = stageFrameFor(view, PHONE.room);
    for (let step = 0; step < 360; step += 5) {
      const orbit: Orbit = { ...DEFAULT_ORBIT, azimuth: (step * Math.PI) / 180 };
      const box = islandScreenBox(orbit, frame, view);
      const rest = islandScreenBox(DEFAULT_ORBIT, frame, view);
      expect(box.right - box.left).toBeLessThanOrEqual(rest.right - rest.left + 1e-6);
      expect(box.bottom - box.top).toBeLessThanOrEqual(rest.bottom - rest.top + 1e-6);
    }
    expect(extent.left).toBeLessThan(0);
  });

  it('counts eight corners: four tips at the slab’s foot and four at the tallest tree', () => {
    expect(ISLAND_CORNERS).toHaveLength(8);
  });
});

describe('stageFrameFor: the whole island at rest, at least 16 points from every edge', () => {
  it('puts the tips at 16 and 377 on a 393-point screen (point 4)', () => {
    const { view, room } = PHONE;
    const box = islandScreenBox(DEFAULT_ORBIT, stageFrameFor(view, room), view);
    expect(box.left).toBeCloseTo(16, 3);
    expect(box.right).toBeCloseTo(377, 3);
  });

  it('centres the island’s projected centre in the free zone (point 3)', () => {
    const { view, room } = PHONE;
    const zone = freeZoneOf(view, room);
    const box = islandScreenBox(DEFAULT_ORBIT, stageFrameFor(view, room), view);
    expect((box.top + box.bottom) / 2).toBeCloseTo((zone.top + zone.bottom) / 2, 3);
    expect((box.left + box.right) / 2).toBeCloseTo(view.width / 2, 3);
  });

  it('lets the height decide when the room is short: the island shrinks, never crosses', () => {
    const view = { width: 375, height: 667 };
    const room = { top: 250, bottom: 420 };
    const zone = freeZoneOf(view, room);
    const box = islandScreenBox(DEFAULT_ORBIT, stageFrameFor(view, room), view);
    expect(box.top).toBeCloseTo(zone.top, 3);
    expect(box.bottom).toBeCloseTo(zone.bottom, 3);
    expect(box.left).toBeGreaterThan(zone.left);
  });

  it('marks the frames whose edges dissolve once zoomed (any but the home garden)', () => {
    expect(stageFrameFor(PHONE.view, PHONE.room).fades).toBeUndefined();
    expect(stageFrameFor(PHONE.view, null, { fades: true }).fades).toBe(true);
  });

  it('refuses a view without a size, and a room with no height left', () => {
    expect(() => stageFrameFor({ width: 0, height: 844 }, PHONE.room)).toThrow(RangeError);
    expect(() => freeZoneOf(PHONE.view, { top: 400, bottom: 420 })).not.toThrow();
    const frame = stageFrameFor(PHONE.view, { top: 400, bottom: 420 });
    expect(frame.widthShare).toBeGreaterThan(0);
  });
});

describe('stagePictureRect: the still picture sits where the 3D garden will be', () => {
  it('spans the frame’s share of the width, centred, at the frame’s height', () => {
    const rect = stagePictureRect(
      { width: 390, height: 844 },
      { kind: 'stage', widthShare: 1.32, centerYShare: 0.44 },
    );
    expect(rect.width).toBeCloseTo(390 * 1.32, 5);
    expect(rect.height).toBeCloseTo((390 * 1.32) / BOX_ASPECT, 5);
    expect(rect.left + rect.width / 2).toBeCloseTo(195, 5);
    expect(rect.top + rect.height / 2).toBeCloseTo(844 * 0.44, 5);
  });

  it('matches the 3D camera’s frame for the same anchor', () => {
    const view = { width: 402, height: 874 };
    const anchor = stageFrameFor(view, { top: 195, bottom: 579 });
    const rect = stagePictureRect(view, anchor);
    const frustum = frustumOf(DEFAULT_ORBIT, view.width / view.height, anchor);
    const metresPerPoint = (frustum.right - frustum.left) / view.width;
    const box = GARDEN_3D.frame;
    expect(rect.width * metresPerPoint).toBeCloseTo(box.width, 4);
    const boxTop = box.centerY + box.height / 2;
    expect(rect.top).toBeCloseTo((frustum.top - boxTop) / metresPerPoint, 3);
  });
});

describe('the stage anchors', () => {
  it('reads the named stage and a measured one alike', () => {
    expect(isStageAnchor('stage')).toBe(true);
    expect(isStageAnchor({ kind: 'stage', widthShare: 1.2, centerYShare: 0.5 })).toBe(true);
    expect(isStageAnchor('center')).toBe(false);
    expect(baseFrame(0.5, 'stage')).toEqual(
      baseFrame(0.5, {
        kind: 'stage',
        widthShare: GARDEN_3D.stage.widthShare,
        centerYShare: GARDEN_3D.stage.centerYShare,
      }),
    );
  });
});

describe('the young garden shows its whole island (D111, D116)', () => {
  it.each([0, 1, 2])('rests as the whole island until its first bed is laid (hizb %i)', (hizb) => {
    expect(homeFramingFor(hizb)).toBe('island');
  });

  it.each([3, 4, 30, 60])('rests close once the first bed is finished (hizb %i)', (hizb) => {
    expect(homeFramingFor(hizb)).toBe('close');
  });

  it('changes at the garden module’s first bed, read from the catalogue', () => {
    expect(FIRST_BED_HIZB).toBe(3);
    expect(homeFramingFor(FIRST_BED_HIZB - 1)).toBe('island');
    expect(homeFramingFor(FIRST_BED_HIZB)).toBe('close');
  });

  it('shows a tree alone on the whole island: the frame does not follow the first plant', () => {
    // The validated planche (5 December 2026): the first tree stands, and the island is whole.
    expect(FIRST_PLANT_HIZB).toBe(2);
    expect(hasPlant(FIRST_PLANT_HIZB)).toBe(true);
    expect(homeFramingFor(FIRST_PLANT_HIZB)).toBe('island');
  });

  it('refuses a count of hizb that is not one', () => {
    expect(() => homeFramingFor(-1)).toThrow(RangeError);
    expect(() => homeFramingFor(Number.NaN)).toThrow(RangeError);
  });

  it('keeps the whole island 16 points from the edges, and lets the close garden pass them', () => {
    const view = { width: 393, height: 852 };
    const room = { top: 170, bottom: 640 };
    const island = islandScreenBox(
      DEFAULT_ORBIT,
      stageFrameFor(view, room, { framing: homeFramingFor(0) }),
      view,
    );
    expect(island.left).toBeGreaterThanOrEqual(GARDEN_3D.island.margin - 0.01);
    expect(island.right).toBeLessThanOrEqual(view.width - GARDEN_3D.island.margin + 0.01);
    const close = islandScreenBox(
      DEFAULT_ORBIT,
      stageFrameFor(view, room, { framing: homeFramingFor(3) }),
      view,
    );
    expect(close.left).toBeLessThan(0);
    expect(close.right).toBeGreaterThan(view.width);
  });

  it('frames the first day’s story as the validated mockup does: the picture box 585 points on 402 (D150)', () => {
    const view = { width: 393, height: 852 };
    const room = { top: 170, bottom: 700 };
    const story = stageFrameFor(view, room, { framing: 'story' });
    expect(story.widthShare).toBeCloseTo(585 / 402, 3);
    const island = islandScreenBox(DEFAULT_ORBIT, story, view);
    // The tips go past the screen's edges, the island centred on its axis.
    expect(island.left).toBeLessThan(0);
    expect(island.right).toBeGreaterThan(view.width);
    expect((island.left + island.right) / 2).toBeCloseTo(view.width / 2, 0);
    // A room too short for it (very large text): the height decides, as for the close garden.
    const short = stageFrameFor(view, { top: 400, bottom: 560 }, { framing: 'story' });
    expect(short.widthShare).toBeLessThan(story.widthShare);
  });
});
