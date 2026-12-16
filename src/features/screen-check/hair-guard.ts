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

/** D166: what the guard held, for the line of the photograph. */
export interface HairGuardHold extends FirstFrameHold {
  /**
   * `guard-held=<ms>ms` (the last GL context's first frame was let go that long after it was first
   * asked), `guard-held=no guard-holding=<ms>ms` (still held, since), or `guard-held=-` (never
   * asked); then `guard-contexts=<n>`, the GL contexts it was asked for.
   */
  describe(): string;
}

/**
 * `clock`: milliseconds. The hold of a context starts when its first frame is first asked, and
 * starts again each time the home's frame moves; it lets the frame go once the frame has stood
 * still for `settledMs`.
 */
export function createFirstFrameHold(
  settledMs: number = GARDEN_3D.groundCheck.settledMs,
  clock: () => number = () => performance.now(),
): HairGuardHold {
  // Per context: the home's frame it waits on and since when; when it was first asked, and when its
  // first frame was let go.
  const holds = new WeakMap<
    object,
    { key: string; since: number; firstAsked: number; letGo: number | null }
  >();
  let lastAsked: object | null = null;
  let contexts = 0;
  const hold = (context: object, anchor: FrameAnchor): boolean => {
    const now = clock();
    const key = keyOf(anchor);
    let held = holds.get(context);
    if (held === undefined) {
      contexts += 1;
      held = { key, since: now, firstAsked: now, letGo: null };
      holds.set(context, held);
    } else if (held.key !== key) {
      held.key = key;
      held.since = now;
    }
    lastAsked = context;
    const isHeld = now - held.since < settledMs;
    if (!isHeld && held.letGo === null) held.letGo = now;
    return isHeld;
  };
  return Object.assign(hold, {
    describe(): string {
      const count = `guard-contexts=${contexts}`;
      const held = lastAsked === null ? undefined : holds.get(lastAsked);
      if (held === undefined) return `guard-held=- ${count}`;
      if (held.letGo === null) {
        return `guard-held=no guard-holding=${Math.round(clock() - held.firstAsked)}ms ${count}`;
      }
      return `guard-held=${Math.round(held.letGo - held.firstAsked)}ms ${count}`;
    },
  });
}
