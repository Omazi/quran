import * as THREE from 'three';

import {
  cameraDirection,
  DEFAULT_ORBIT,
  frustumOf,
  type FrameAnchor,
  type Orbit,
} from '../camera-rig';
import { GARDEN_3D } from '../config';
import { projectGardenPoint, type GardenPoint } from '../project-point';

const VIEW = { width: 393, height: 852 };

/** The camera exactly as `garden-three.ts` `setOrbit` places it, projected by three.js itself. */
function threeProjection(orbit: Orbit, anchor: FrameAnchor, point: GardenPoint) {
  const { near, far, distance } = GARDEN_3D.camera;
  const frame = frustumOf(orbit, VIEW.width / VIEW.height, anchor);
  const camera = new THREE.OrthographicCamera(
    frame.left,
    frame.right,
    frame.top,
    frame.bottom,
    near,
    far,
  );
  const target = new THREE.Vector3(...GARDEN_3D.picture.target);
  const [x, y, z] = cameraDirection(orbit);
  camera.position.set(target.x + x * distance, target.y + y * distance, target.z + z * distance);
  camera.up.set(0, 1, 0);
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const ndc = new THREE.Vector3(...point).project(camera);
  return { x: ((ndc.x + 1) / 2) * VIEW.width, y: ((1 - ndc.y) / 2) * VIEW.height };
}

const ORBITS: readonly [string, Orbit][] = [
  ['at rest (the picture)', DEFAULT_ORBIT],
  ['turned a quarter', { ...DEFAULT_ORBIT, azimuth: Math.PI / 2 }],
  ['turned and raised', { ...DEFAULT_ORBIT, azimuth: -2.1, elevation: 0.9 }],
  ['zoomed in and panned', { ...DEFAULT_ORBIT, azimuth: 0.4, zoom: 1.8, panX: 1.5, panY: -2 }],
];

const POINTS: readonly GardenPoint[] = [
  [0, 0, 0],
  [4.5, 0, 4.5],
  [-6, 0, 3],
  [2, 3, -7],
];

describe('projectGardenPoint: where a point of the garden lands on the screen', () => {
  it.each(ORBITS)('lands where three.js draws it, %s', (_name, orbit) => {
    for (const anchor of [
      'stage',
      'bottom',
      { kind: 'stage', widthShare: 1.2, centerYShare: 0.5 },
    ] as const) {
      for (const point of POINTS) {
        const shown = projectGardenPoint(orbit, anchor, VIEW, point);
        const expected = threeProjection(orbit, anchor, point);
        expect(shown.x).toBeCloseTo(expected.x, 6);
        expect(shown.y).toBeCloseTo(expected.y, 6);
        expect(shown.isInFront).toBe(true);
      }
    }
  });

  it('says when a point lies behind the camera, so that nothing is pinned to it', () => {
    const [x, y, z] = cameraDirection(DEFAULT_ORBIT);
    const far = GARDEN_3D.camera.distance + 10;
    const behind = projectGardenPoint(DEFAULT_ORBIT, 'stage', VIEW, [
      x * far,
      1.5 + y * far,
      z * far,
    ]);
    expect(behind.isInFront).toBe(false);
  });

  it('refuses a view without a size', () => {
    expect(() =>
      projectGardenPoint(DEFAULT_ORBIT, 'stage', { width: 0, height: 852 }, [0, 0, 0]),
    ).toThrow(RangeError);
  });
});
