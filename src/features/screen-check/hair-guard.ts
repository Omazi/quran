/**
 * CHECK BUILD ONLY (loaded by `rest-signal.tsx`; a published bundle does not contain it). The hair's
 * guard (D164): the iOS check's one launch that keeps D161's correction honest. On the simulator the
 * lake of the ripe garden was lost when the first frame of a GL context left before the home had
 * measured its room (D158); the app now wears the camera's hair from its second frame
 * (`GardenThree.setOrbit`, `GARDEN_3D.cameraHair`). The guard launch (`-screenCheckHairGuard 1`) puts
 * the app back in that case: the first frame of each context waits until the home's frame has not
 * moved for `GARDEN_3D.groundCheck.settledMs`, and the home keeps no flat ground under its 3D
 * (`living-home.tsx`), so that only the GL shows the lake: the photograph at rest must have it.
 * What the home's frame is, and nothing else, is read here; the frame is drawn by the app's own
 * code (`drawFrame`).
 */

import type { FrameAnchor } from '@/features/garden/garden3d/camera-rig';
import { GARDEN_3D } from '@/features/garden/garden3d/config';
import type { FirstFrameHold } from '@/features/garden/garden3d/ground-check';

/** The home's frame as a key: a change of key is a move (a thousandth of the width is not). */
function keyOf(anchor: FrameAnchor): string {
  if (typeof anchor !== 'object') return anchor;
  return `${anchor.widthShare.toFixed(3)}/${anchor.centerYShare.toFixed(3)}`;
}

/**
 * `clock`: milliseconds. The hold of a context starts when its first frame is first asked, and
 * starts again each time the home's frame moves; it lets the frame go once the frame has stood
 * still for `settledMs`.
 */
export function createFirstFrameHold(
  settledMs: number = GARDEN_3D.groundCheck.settledMs,
  clock: () => number = () => performance.now(),
): FirstFrameHold {
  const holds = new WeakMap<object, { key: string; since: number }>();
  return (context, anchor) => {
    const now = clock();
    const key = keyOf(anchor);
    let hold = holds.get(context);
    if (hold === undefined || hold.key !== key) {
      hold = { key, since: now };
      holds.set(context, hold);
    }
    return now - hold.since < settledMs;
  };
}
