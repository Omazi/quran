/**
 * What the level-1 plot lays underfoot (the paving of its walks, the lawns of its four beds), and
 * the rule of what stands on it (D116).
 *
 * Pure: no three.js, no browser. Used by the bake page and tested under Node.
 */

/** The top of the paving and of a bed's lawn, in metres above the bare earth (bake-scene.js). */
export const PAVING_TOP = 0.08;
export const LAWN_TOP = 0.062;

/**
 * The height of the ground at a place of the level-1 plot. `isThere(id)`: whether the ground the
 * element `id` lays (the paving, a bed) counts.
 */
export function groundHeight(plot, x, z, isThere) {
  const ax = Math.abs(x);
  const az = Math.abs(z);
  const { walk, bed } = plot;
  const onWalk = (ax < walk.plaza && az < walk.plaza) || ax < walk.to || az < walk.to;
  if (onWalk && isThere('paving')) return PAVING_TOP;
  if (ax >= bed.from && ax <= bed.to && az >= bed.from && az <= bed.to) {
    const here = Object.entries(plot.beds).find(
      ([, [sx, sz]]) => sx === Math.sign(x) && sz === Math.sign(z),
    );
    if (here && isThere(here[0])) return LAWN_TOP;
  }
  return 0;
}

/**
 * A thing stands on the ground that was there when it came: the height `item` stands at, in a
 * stage that has unlocked what `has(id)` says. A tree planted before its bed keeps its foot in the
 * earth when the bed is laid around it: it is the same piece before and after, so the bed's
 * arrival neither lifts it nor makes it grow again. What comes with its ground or after it stands
 * on it, as always.
 */
export function standingHeight(plot, catalogue, item, has) {
  const hizbOf = (id) => {
    const element = catalogue.find((e) => e.id === id);
    if (element === undefined)
      throw new RangeError(`Ground: the catalogue has no element "${id}".`);
    return element.hizb;
  };
  const arrival = hizbOf(item.element);
  return groundHeight(plot, item.x, item.z, (id) => has(id) && hizbOf(id) <= arrival);
}
