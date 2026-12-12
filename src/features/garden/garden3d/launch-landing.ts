/**
 * Where the entrance « On descend dans le jardin » lands on the home garden at rest (D149): the
 * basin the drop falls into, the ends of the four canals the light runs to, and the horizon where
 * the lake melts into the sky — the same camera as the pictures and the 3D garden at rest
 * (`projectGardenPoint`), so that the descent ends exactly on the screen it reveals. Pure.
 */
import { cameraDirection, DEFAULT_ORBIT, type FrameAnchor } from './camera-rig';
import { GARDEN_3D } from './config';
import { projectGardenPoint, type ProjectionView } from './project-point';

export interface LandingPoints {
  readonly basin: { readonly x: number; readonly y: number };
  readonly canals: readonly { readonly x: number; readonly y: number }[];
  readonly horizonY: number;
}

/** The landing's points on a view of `view` points whose top left is at `offset` in the window. */
export function landingPoints(
  anchor: FrameAnchor,
  view: ProjectionView,
  offset: { readonly x: number; readonly y: number },
): LandingPoints {
  const { canalReach, basinLift } = GARDEN_3D.launchLanding;
  const at = (point: readonly [number, number, number]) => {
    const p = projectGardenPoint(DEFAULT_ORBIT, anchor, view, point);
    return { x: p.x + offset.x, y: p.y + offset.y };
  };
  const reach = GARDEN_3D.island.half * canalReach;
  const [dx, , dz] = cameraDirection(DEFAULT_ORBIT);
  const across = Math.hypot(dx, dz);
  const { from, to } = GARDEN_3D.lake.fade.water;
  const far = (from + to) / 2;
  const horizon = at([(-dx / across) * far, GARDEN_3D.lake.waterY, (-dz / across) * far]);
  return {
    basin: at([0, basinLift, 0]),
    canals: [at([reach, 0, 0]), at([-reach, 0, 0]), at([0, 0, reach]), at([0, 0, -reach])],
    horizonY: horizon.y,
  };
}
