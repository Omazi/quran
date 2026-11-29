import { baseFrame, frustumOf, DEFAULT_ORBIT, isStageAnchor } from '../camera-rig';
import { GARDEN_3D } from '../config';
import { projectGardenPoint } from '../project-point';
import { earlyFrameZoom, stageFrameFor, stagePictureRect } from '../stage-frame';

const BOX_ASPECT = 1170 / 816;
/** Share of the box's height between its edges and the garden (the 16 px the pictures were cut with). */
const MARGIN = 16 / 816;

/**
 * The validated mockup's phone (390 × 844 shots): header ends at 180; the v3 dock (64 points
 * shorter than the panel, which started at 529) starts at 593.
 */
const MOCKUP = { view: { width: 390, height: 844 }, room: { top: 180, bottom: 593 } };

describe('stageFrameFor: the home garden fills the width and rests on the panel', () => {
  it('reproduces the mockup’s frame on the mockup’s phone (1.46 times the width, v3)', () => {
    const frame = stageFrameFor(MOCKUP.view, MOCKUP.room);
    expect(frame.kind).toBe('stage');
    expect(frame.widthShare).toBeCloseTo(GARDEN_3D.stage.widthShare, 5);
  });

  it('centres the garden where the maquette does when the room allows it (v3)', () => {
    const { view, room } = MOCKUP;
    const frame = stageFrameFor(view, room);
    expect(frame.centerYShare).toBeCloseTo(GARDEN_3D.stage.centerYShare, 5);
    const rect = stagePictureRect(view, frame);
    // Above the dock, under the header.
    expect(rect.top + rect.height * (1 - MARGIN)).toBeLessThanOrEqual(
      room.bottom - GARDEN_3D.stage.gapAbovePanel,
    );
    expect(rect.top + rect.height * MARGIN).toBeGreaterThanOrEqual(room.top);
  });

  it('never lets the garden slide under the dock: on a low dock it rests just above it', () => {
    const view = { width: 402, height: 874 };
    const room = { top: 195, bottom: 560 };
    const frame = stageFrameFor(view, room);
    const rect = stagePictureRect(view, frame);
    expect(rect.top + rect.height * (1 - MARGIN)).toBeCloseTo(
      560 - GARDEN_3D.stage.gapAbovePanel,
      3,
    );
  });

  it('shrinks on a short phone so that the garden stays under the header', () => {
    const view = { width: 375, height: 667 };
    const room = { top: 170, bottom: 430 };
    const frame = stageFrameFor(view, room);
    const rect = stagePictureRect(view, frame);
    expect(frame.widthShare).toBeLessThan(GARDEN_3D.stage.widthShare);
    expect(rect.top + rect.height * MARGIN).toBeCloseTo(room.top, 3);
  });

  it('never goes narrower than the screen: past that the header floats over the garden', () => {
    const frame = stageFrameFor({ width: 375, height: 667 }, { top: 300, bottom: 360 });
    expect(frame.widthShare).toBe(GARDEN_3D.stage.minWidthShare);
  });

  it('keeps the mockup’s frame while the room is not measured yet', () => {
    const frame = stageFrameFor({ width: 390, height: 844 }, null);
    expect(frame.widthShare).toBe(GARDEN_3D.stage.widthShare);
    expect(frame.centerYShare).toBe(GARDEN_3D.stage.centerYShare);
  });

  it('refuses a view without a size', () => {
    expect(() => stageFrameFor({ width: 0, height: 844 }, MOCKUP.room)).toThrow(RangeError);
  });
});

describe('stagePictureRect: the still picture sits where the 3D garden will be', () => {
  it('spans the frame’s share of the width, centred, at the frame’s height', () => {
    const rect = stagePictureRect(
      { width: 390, height: 844 },
      {
        kind: 'stage',
        widthShare: 1.32,
        centerYShare: 0.44,
      },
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
    // The box of the pictures, in metres, seen through the camera: the same points on screen.
    const box = GARDEN_3D.frame;
    expect(rect.width * metresPerPoint).toBeCloseTo(box.width, 4);
    const boxTop = box.centerY + box.height / 2;
    expect(rect.top).toBeCloseTo((frustum.top - boxTop) / metresPerPoint, 3);
  });
});

describe('the stage anchors', () => {
  it('reads the named mockup stage and a measured one alike', () => {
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

describe('a new garden is framed closer, around its fountain (brief of 29 November 2026)', () => {
  const view = { width: 393, height: 852 };
  const room = { top: 190, bottom: 690 };

  it('zooms the most with no hizb, less and less, and not at all from the tenth', () => {
    expect(earlyFrameZoom(0)).toBeCloseTo(GARDEN_3D.stage.early.zoom, 6);
    expect(earlyFrameZoom(5)).toBeCloseTo(1 + (GARDEN_3D.stage.early.zoom - 1) / 2, 6);
    expect(earlyFrameZoom(10)).toBe(1);
    expect(earlyFrameZoom(42)).toBe(1);
    expect(() => earlyFrameZoom(-1)).toThrow(RangeError);
  });

  it('keeps the fountain where it was on the screen, the garden grown around it', () => {
    const base = stageFrameFor(view, room);
    const close = stageFrameFor(view, room, 1.4);
    expect(close.widthShare).toBeCloseTo(base.widthShare * 1.4, 6);
    const fountain = (frame: typeof base) =>
      projectGardenPoint(DEFAULT_ORBIT, frame, view, GARDEN_3D.centreAnchor);
    expect(fountain(close).y).toBeCloseTo(fountain(base).y, 3);
  });

  it('is the plain frame at zoom 1, and refuses a zoom below 1', () => {
    expect(stageFrameFor(view, room, 1)).toEqual(stageFrameFor(view, room));
    expect(() => stageFrameFor(view, room, 0.8)).toThrow(RangeError);
  });
});
