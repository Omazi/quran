/**
 * The flat ground kept under the home garden (D159) is a net: where the 3D garden does not draw
 * its lake or its earth, the flat one is seen. It is only right where the 3D horizon is where the
 * flat one starts, so it follows the cases whose horizon is known without looking at each frame,
 * and gives way in the others. Pure.
 *
 * Known: the camera at rest (azimuth apart: the horizon is behind the island, whatever the angle),
 * and the frame moving by itself (the island, then the close garden; contemplating), which
 * `GardenSurface` moves in a set time on a set curve. Not known: a tilted, zoomed or moved camera
 * (the person's drag or pinch, the glide to the plant that grows): there the flat ground goes.
 */
import type { Orbit } from './camera-rig';
import { DEFAULT_ORBIT } from './camera-rig';
import { GARDEN_3D } from './config';
import type { StageFraming } from './stage-frame';

/**
 * Whether the camera's horizon is the rest's: the tilt, the zoom and the frame's shift are at
 * rest (the same hair of difference as `sameOrbit`). The turn does not move the horizon.
 */
export function isHorizonAtRest(orbit: Orbit): boolean {
  const { epsilon } = GARDEN_3D.settle;
  return (
    Math.abs(orbit.elevation - DEFAULT_ORBIT.elevation) < epsilon &&
    Math.abs(orbit.zoom - DEFAULT_ORBIT.zoom) < epsilon &&
    Math.abs(orbit.panX - DEFAULT_ORBIT.panX) < epsilon &&
    Math.abs(orbit.panY - DEFAULT_ORBIT.panY) < epsilon
  );
}

/** What moves the frame the horizon is the one of. */
export interface GroundMove {
  readonly framing: StageFraming;
  readonly isContemplating: boolean;
}

/**
 * How long the flat ground's horizon takes to go to its new place, in milliseconds: the time the
 * 3D frame takes (`GardenSurface.setAnchor` and `contemplate`), 0 for a move at once. `glides`:
 * the garden is seen and motion is not reduced. `tellsStory`: the first day moves its frame by a
 * glide at every change (D152).
 */
export function groundGlideMs(
  was: GroundMove,
  now: GroundMove,
  options: { readonly glides: boolean; readonly tellsStory: boolean },
): number {
  if (!options.glides) return 0;
  const { contemplate, framing } = GARDEN_3D;
  if (now.isContemplating !== was.isContemplating) {
    return now.isContemplating ? contemplate.toMs : contemplate.backMs;
  }
  return options.tellsStory || now.framing !== was.framing ? framing.changeMs : 0;
}
