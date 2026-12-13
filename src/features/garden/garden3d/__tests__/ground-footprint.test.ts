/**
 * The ground covers everything the camera sees (D152). The simulator showed a straight cut in the
 * first day's ground (the goal, and the drought in Arabic): was it the edge of a ground plane too
 * small for the camera? Measured: no. Every point of the screen looks at the ground well inside
 * the plane (260 m a side), at both framings of the story and on every iPhone the app runs on
 * (portrait, no iPad: app.json); the cut is the 3D's drawing on that simulator, and the story now
 * keeps its 2D ground under it (story-ground.test.tsx). This pins the geometry.
 */
import { cameraDirection, DEFAULT_ORBIT, frustumOf } from '../camera-rig';
import { GARDEN_3D } from '../config';
import { stageFrameFor, type StageRoom, type ViewSize } from '../stage-frame';

/** Where the camera's ray through a point of the screen meets the ground plane, in metres. */
function groundUnder(
  view: ViewSize,
  room: StageRoom,
  framing: 'story' | 'island',
  px: number,
  py: number,
) {
  const orbit = DEFAULT_ORBIT;
  const frame = frustumOf(orbit, view.width / view.height, stageFrameFor(view, room, { framing }));
  const [dx, dy, dz] = cameraDirection(orbit);
  const length = Math.hypot(dz, dx);
  const right = [dz / length, 0, -dx / length];
  const up = [
    dy * (right[2] ?? 0) - dz * (right[1] ?? 0),
    dz * (right[0] ?? 0) - dx * (right[2] ?? 0),
    dx * (right[1] ?? 0) - dy * (right[0] ?? 0),
  ];
  const across = frame.left + (px / view.width) * (frame.right - frame.left);
  const high = frame.top - (py / view.height) * (frame.top - frame.bottom);
  const [tx, ty, tz] = GARDEN_3D.picture.target;
  const onPlane = [0, 1, 2].map((k) => [tx, ty, tz][k]! + across * right[k]! + high * up[k]!) as [
    number,
    number,
    number,
  ];
  // Orthographic: every ray goes along -direction; down to the earth's height.
  const t = (onPlane[1] - GARDEN_3D.lake.earthY) / dy;
  return { x: onPlane[0] - dx * t, z: onPlane[2] - dz * t };
}

/** The iPhones the app runs on, in points: the smallest, the simulator's, the largest. */
const SCREENS: readonly ViewSize[] = [
  { width: 375, height: 667 },
  { width: 402, height: 874 },
  { width: 440, height: 956 },
];

/** The rooms the story leaves its garden: under the words, over the thread; over the goal's sheet. */
const FRAMINGS: readonly { framing: 'story' | 'island'; room: (view: ViewSize) => StageRoom }[] = [
  { framing: 'story', room: (view) => ({ top: 200, bottom: view.height - 120 }) },
  { framing: 'island', room: (view) => ({ top: 100, bottom: view.height * 0.45 }) },
  // Large text: the sheet takes most of the screen.
  { framing: 'island', room: () => ({ top: 120, bottom: 260 }) },
];

/** Room to spare between what the camera sees and the plane's edge. */
const MARGIN_M = 40;

describe('the ground under the camera (D152)', () => {
  it.each(SCREENS)(
    'covers every point of a $width × $height screen, with room to spare',
    (view) => {
      const half = GARDEN_3D.lake.size / 2;
      for (const { framing, room } of FRAMINGS) {
        for (const [px, py] of [
          [0, 0],
          [view.width, 0],
          [0, view.height],
          [view.width, view.height],
          [view.width / 2, view.height],
        ] as const) {
          const ground = groundUnder(view, room(view), framing, px, py);
          expect(Math.abs(ground.x)).toBeLessThan(half - MARGIN_M);
          expect(Math.abs(ground.z)).toBeLessThan(half - MARGIN_M);
        }
      }
    },
  );

  it('keeps the camera’s near and far planes away from the ground it sees', () => {
    const view = SCREENS[2]!;
    const [dx, dy, dz] = cameraDirection(DEFAULT_ORBIT);
    for (const { framing, room } of FRAMINGS) {
      for (const [px, py] of [
        [0, 0],
        [view.width, view.height],
      ] as const) {
        const ground = groundUnder(view, room(view), framing, px, py);
        const [tx, ty, tz] = GARDEN_3D.picture.target;
        const depth =
          GARDEN_3D.camera.distance -
          ((ground.x - tx) * dx + (GARDEN_3D.lake.earthY - ty) * dy + (ground.z - tz) * dz);
        expect(depth).toBeGreaterThan(GARDEN_3D.camera.near + 10);
        expect(depth).toBeLessThan(GARDEN_3D.camera.far - 10);
      }
    }
  });
});
