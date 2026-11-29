/**
 * Where a point of the 3D garden lands on the screen (home design B, approved by the owner on 29
 * November 2026: the line of what grows is a callout pinned to the plant). Pure: the same camera
 * as `garden-three.ts` `setOrbit` (an orthographic view framed by `frustumOf`), worked out from
 * the orbit with the numbers of `glide.ts`, so it costs a few multiplications and needs no GL.
 */

import { cameraDirection, frustumOf, type FrameAnchor, type Orbit } from './camera-rig';
import { GARDEN_3D } from './config';
import { viewPlaneOffset } from './glide';

export type GardenPoint = readonly [number, number, number];

/** A point of the garden on the view, in points from its top left. */
export interface ProjectedPoint {
  readonly x: number;
  readonly y: number;
  /**
   * False when the point lies behind the camera's plane (never for a point of the plot, which the
   * camera always sees from 120 m away; kept so that a caller never pins a label to nothing).
   */
  readonly isInFront: boolean;
}

export interface ProjectionView {
  readonly width: number;
  readonly height: number;
}

/**
 * The point `point` (metres, in the garden's frame) on a view of `view` points seen through
 * `orbit`, with the picture's frame resting at `anchor`.
 */
export function projectGardenPoint(
  orbit: Orbit,
  anchor: FrameAnchor,
  view: ProjectionView,
  point: GardenPoint,
): ProjectedPoint {
  if (!(view.width > 0 && view.height > 0)) {
    throw new RangeError(
      `A projection needs a view with a size, not ${view.width} × ${view.height}.`,
    );
  }
  const frame = frustumOf(orbit, view.width / view.height, anchor);
  const offset = viewPlaneOffset(orbit, point);
  const [dx, dy, dz] = cameraDirection(orbit);
  const [tx, ty, tz] = GARDEN_3D.picture.target;
  // How far the point is towards the camera from the point looked at: past the camera, behind it.
  const towardsCamera = (point[0] - tx) * dx + (point[1] - ty) * dy + (point[2] - tz) * dz;
  return {
    x: ((offset.x - frame.left) / (frame.right - frame.left)) * view.width,
    y: ((frame.top - offset.y) / (frame.top - frame.bottom)) * view.height,
    isInFront: towardsCamera < GARDEN_3D.camera.distance - GARDEN_3D.camera.near,
  };
}
