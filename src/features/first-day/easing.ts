/**
 * The app's motion curves (`motion.curves`), solved on the JavaScript thread for what the story
 * moves outside Reanimated: the sky's colours and the lake's reach (D150).
 */

/** A cubic Bézier easing (x1, y1, x2, y2) solved for x, as a browser does. */
export function cubicBezier(
  curve: readonly [number, number, number, number],
): (x: number) => number {
  const [x1, y1, x2, y2] = curve;
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let u = x;
    for (let i = 0; i < 8; i += 1) {
      const d = ((ax * u + bx) * u + cx) * u - x;
      const slope = (3 * ax * u + 2 * bx) * u + cx;
      if (Math.abs(d) < 1e-5 || slope === 0) break;
      u -= d / slope;
    }
    return ((ay * u + by) * u + cy) * u;
  };
}
