/**
 * The height of a native view now, read in a layout effect: before the frame is drawn, so that a
 * layout that does not fit is changed in the same frame and never seen (reactnative.dev › Layout
 * measurements: « apply changes in the same frame when the measurements are computed »). A view's
 * element gives `getBoundingClientRect` on a phone (React Native's element nodes) as in a browser.
 * Null where it cannot be read at once (the tests' views): `onLayout` then tells, a frame later.
 */
export function heightNow(view: unknown): number | null {
  if (view === null || typeof view !== 'object') return null;
  const measure = (view as { getBoundingClientRect?: () => { height: number } })
    .getBoundingClientRect;
  if (typeof measure !== 'function') return null;
  const { height } = measure.call(view);
  return Number.isFinite(height) && height > 0 ? height : null;
}
