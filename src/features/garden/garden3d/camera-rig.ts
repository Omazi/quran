/**
 * Where the camera of the 3D garden is, and how gestures move it. Pure: numbers in, numbers out.
 *
 * The default orbit is the camera of the pictures: same corner, same height, same frame, so that
 * the garden at rest is the picture (D40). A drag turns the garden around its vertical axis and
 * tilts it a little; a pinch zooms, around the point between the fingers; the camera never goes
 * under the plot nor further than the picture.
 */

import { GARDEN_3D } from './config';

export interface Orbit {
  /** Turn around the vertical axis from the pictures' corner, in radians. Any value. */
  readonly azimuth: number;
  /** Height of the camera above the horizon, in radians. */
  readonly elevation: number;
  /** 1 is the picture's frame; 2 shows half of it. */
  readonly zoom: number;
  /** Shift of the frame, in metres of the view plane, once zoomed. */
  readonly panX: number;
  readonly panY: number;
}

export const DEFAULT_ORBIT: Orbit = {
  azimuth: 0,
  elevation: GARDEN_3D.picture.elevation,
  zoom: 1,
  panX: 0,
  panY: 0,
};

/**
 * A measured frame: the picture's box spans `widthShare` of the view's width, its centre at
 * `centerYShare` of its height (`stageFrameFor` works it out so that the whole island fits).
 */
export interface StageFrame {
  readonly kind: 'stage';
  readonly widthShare: number;
  readonly centerYShare: number;
  /**
   * The view's edges dissolve into the page once zoomed (a garden in its own view: a friend's, a
   * badge's). The home garden's view is the whole screen under its sky: nothing to dissolve.
   */
  readonly fades?: boolean;
}

/**
 * Where the picture's frame rests in a view taller than itself: on its bottom edge, in its middle,
 * `stage`, the home garden of the mockup's phone (`GARDEN_3D.stage`), or a measured stage.
 */
export type FrameAnchor = 'bottom' | 'center' | 'stage' | StageFrame;

/** The first guess of a stage, before its view is measured (`GARDEN_3D.stage`). */
export const MOCKUP_STAGE: StageFrame = {
  kind: 'stage',
  widthShare: GARDEN_3D.stage.widthShare,
  centerYShare: GARDEN_3D.stage.centerYShare,
};

export function isStageAnchor(anchor: FrameAnchor): anchor is 'stage' | StageFrame {
  return anchor === 'stage' || typeof anchor === 'object';
}

/**
 * Whether the view's edges dissolve into the page once zoomed: a still garden in its band or its
 * own view, or a measured frame that asks for it; never the home garden under its sky.
 */
export function fadesAtEdges(anchor: FrameAnchor): boolean {
  if (anchor === 'stage') return false;
  if (typeof anchor === 'object') return anchor.fades === true;
  return true;
}

/**
 * How much the close-up zooms are multiplied by for this frame (`GARDEN_3D.closeUp`): the frame
 * the previous build rested on over the island's frame, never less than 1.
 */
export function closeUpOf(anchor: FrameAnchor): number {
  if (typeof anchor !== 'object') return 1;
  // A frame without a width (never measured so, D92): no close-up, rather than an endless zoom.
  if (!(anchor.widthShare > 0 && Number.isFinite(anchor.widthShare))) return 1;
  const { home, ownView } = GARDEN_3D.closeUp;
  const before = anchor.fades === true ? ownView : home;
  return Math.max(1, before / anchor.widthShare);
}

export interface Frustum {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

const TWO_PI = 2 * Math.PI;

/** Past a limit, the value moves less and less, up to `overshoot` beyond it (iOS's rubber band). */
export function rubberBand(value: number, min: number, max: number, overshoot: number): number {
  const band = (excess: number) => overshoot * (1 - 1 / (excess / overshoot + 1));
  if (value > max) return max + band(value - max);
  if (value < min) return min - band(min - value);
  return value;
}

/**
 * The value `rubberBand` was given, from what it gave: a gesture that starts while the view is
 * still past a limit (caught during its spring back) goes on from where it is, without a jump.
 */
export function unRubberBand(value: number, min: number, max: number, overshoot: number): number {
  // `band` never reaches `overshoot`: a value at it or beyond is taken as just inside it.
  const unband = (shown: number) => {
    const kept = Math.min(shown, overshoot * UNBAND_CEILING);
    return (kept * overshoot) / (overshoot - kept);
  };
  if (value > max) return max + unband(value - max);
  if (value < min) return min - unband(min - value);
  return value;
}

/** How close to its full overshoot a shown value is taken to be, at most, when undone. */
const UNBAND_CEILING = 0.98;

function depthInView(elevation: number): number {
  const { depth, height } = GARDEN_3D.fit;
  return depth * Math.sin(elevation) + height * Math.cos(elevation);
}

/** How much wider the frame is than the picture's, so that a raised camera sees the whole plot. */
function elevationFit(elevation: number): number {
  return Math.max(1, depthInView(elevation) / depthInView(GARDEN_3D.picture.elevation));
}

/**
 * The frame at zoom 1 for a view of this aspect (width over height): the picture's box, whole,
 * resting on the bottom edge of a taller view and centred in a wider one, as the pictures sit in
 * `GardenScene`.
 */
export function baseFrame(
  aspect: number,
  anchor: FrameAnchor,
): {
  centerX: number;
  centerY: number;
  width: number;
  height: number;
} {
  const { width, height, centerX, centerY } = GARDEN_3D.frame;
  if (isStageAnchor(anchor)) {
    // The box spans `widthShare` of the view's width; its centre sits at `centerYShare` from the top.
    const { widthShare, centerYShare } = anchor === 'stage' ? MOCKUP_STAGE : anchor;
    const stageWidth = width / widthShare;
    const stageHeight = stageWidth / aspect;
    return {
      centerX,
      centerY: centerY + (centerYShare - 0.5) * stageHeight,
      width: stageWidth,
      height: stageHeight,
    };
  }
  if (aspect >= width / height) {
    return { centerX, centerY, width: height * aspect, height };
  }
  const tallHeight = width / aspect;
  if (anchor === 'center') return { centerX, centerY, width, height: tallHeight };
  const bottom = centerY - height / 2;
  return { centerX, centerY: bottom + tallHeight / 2, width, height: tallHeight };
}

/** The orthographic frame, in metres around the point the camera looks at. */
export function frustumOf(orbit: Orbit, aspect: number, anchor: FrameAnchor = 'bottom'): Frustum {
  const base = baseFrame(aspect, anchor);
  const scale = elevationFit(orbit.elevation) / orbit.zoom;
  const halfWidth = (base.width * scale) / 2;
  const halfHeight = (base.height * scale) / 2;
  const centerX = base.centerX + orbit.panX;
  const centerY = base.centerY + orbit.panY;
  return {
    left: centerX - halfWidth,
    right: centerX + halfWidth,
    top: centerY + halfHeight,
    bottom: centerY - halfHeight,
  };
}

/**
 * Whether a frame can be handed to the GL: numbers only, neither empty nor inverted (D92). A
 * projection matrix built from anything else is not a number, and the GL must never see one.
 */
export function isDrawableFrame(frame: Frustum): boolean {
  return (
    Number.isFinite(frame.left) &&
    Number.isFinite(frame.right) &&
    Number.isFinite(frame.top) &&
    Number.isFinite(frame.bottom) &&
    frame.right > frame.left &&
    frame.top > frame.bottom
  );
}

/** The unit vector from the point looked at to the camera. */
export function cameraDirection(orbit: Orbit): [number, number, number] {
  const azimuth = GARDEN_3D.picture.azimuth + orbit.azimuth;
  const { elevation } = orbit;
  return [
    Math.sin(azimuth) * Math.cos(elevation),
    Math.sin(elevation),
    Math.cos(azimuth) * Math.cos(elevation),
  ];
}

/** Radians per point of drag, so that the rim of the garden moves exactly with the finger. */
export function radiansPerPoint(
  orbit: Orbit,
  viewWidth: number,
  aspect: number,
  anchor: FrameAnchor = 'bottom',
): number {
  const frame = frustumOf(orbit, aspect, anchor);
  const rimPoints = (GARDEN_3D.rimRadius / (frame.right - frame.left)) * viewWidth;
  return 1 / rimPoints;
}

/**
 * The orbit after a drag of (dx, dy) points from `start`. Horizontal turns the garden toward the
 * finger; vertical tilts it, a downward drag showing more of the top, with resistance past the
 * limits.
 */
export function orbitAfterDrag(
  start: Orbit,
  drag: { dx: number; dy: number },
  viewWidth: number,
  aspect: number,
  anchor: FrameAnchor = 'bottom',
): Orbit {
  const perPoint = radiansPerPoint(start, viewWidth, aspect, anchor);
  const { min, max, overshoot } = GARDEN_3D.elevation;
  const from = unRubberBand(start.elevation, min, max, overshoot);
  return {
    ...start,
    azimuth: start.azimuth - drag.dx * perPoint,
    elevation: rubberBand(from + drag.dy * perPoint, min, max, overshoot),
  };
}

/** Where a point of the view is, in metres from the centre of the frame (y up). */
export function viewOffset(
  orbit: Orbit,
  aspect: number,
  view: { width: number; height: number },
  point: { x: number; y: number },
  anchor: FrameAnchor = 'bottom',
): { x: number; y: number } {
  const frame = frustumOf(orbit, aspect, anchor);
  return {
    x: (point.x / view.width - 0.5) * (frame.right - frame.left),
    y: (0.5 - point.y / view.height) * (frame.top - frame.bottom),
  };
}

/**
 * The orbit after a pinch of `scale` from `start`. `focalStart` is where the fingers met, and
 * `focalNow` where they are, in metres from the centre of the start frame: the point that was
 * between the fingers stays between them. Resistance past the zoom limits; `closeUp` multiplies
 * the maximum (`closeUpOf`).
 */
export function orbitAfterPinch(
  start: Orbit,
  scale: number,
  focalStart: { x: number; y: number },
  focalNow: { x: number; y: number } = focalStart,
  closeUp = 1,
): Orbit {
  const { min, overshoot } = GARDEN_3D.zoom;
  const max = GARDEN_3D.zoom.max * closeUp;
  // The resistance works on ratios: a zoom twice past the limit feels the same in and out. A start
  // already past a limit (caught during its spring back) is first undone, so nothing jumps.
  const logMin = Math.log(min);
  const logMax = Math.log(max);
  const logOvershoot = Math.log(overshoot);
  const ratio = unRubberBand(Math.log(start.zoom), logMin, logMax, logOvershoot) + Math.log(scale);
  const zoom = Math.exp(rubberBand(ratio, logMin, logMax, logOvershoot));
  const shrink = start.zoom / zoom;
  // The frame follows the fingers past its limits too, with resistance (gestures skill, "Rubber-band
  // at the edges"): a hard stop left a dead zone the fingers had to cross back before anything moved.
  const before = panLimits(start);
  const after = panLimits({ ...start, zoom });
  const { x: overX, y: overY } = panOvershoot();
  const rawX = unRubberBand(start.panX, -before.x, before.x, overX);
  const rawY = unRubberBand(start.panY, -before.y, before.y, overY);
  return {
    ...start,
    zoom,
    panX: rubberBand(rawX + focalStart.x - focalNow.x * shrink, -after.x, after.x, overX),
    panY: rubberBand(rawY + focalStart.y - focalNow.y * shrink, -after.y, after.y, overY),
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * How far the frame may move from the picture's, in metres: only part of the room, so that the
 * garden's centre stays well inside the view, never at its edge. At zoom 1, nothing.
 */
function panLimits(orbit: Orbit): { x: number; y: number } {
  const { width, height } = GARDEN_3D.frame;
  const room = Math.max(0, 1 - 1 / orbit.zoom) * elevationFit(orbit.elevation) * GARDEN_3D.panReach;
  return { x: (width / 2) * room, y: (height / 2) * room };
}

/** How far past its limits the frame follows the fingers, with resistance, in metres. */
function panOvershoot(): { x: number; y: number } {
  const { width, height } = GARDEN_3D.frame;
  return { x: (width / 2) * GARDEN_3D.panOvershoot, y: (height / 2) * GARDEN_3D.panOvershoot };
}

/** The frame stays within `panReach` of the picture's frame: at zoom 1 there is no pan at all. */
function clampPan(orbit: Orbit): Orbit {
  const limits = panLimits(orbit);
  return {
    ...orbit,
    panX: clamp(orbit.panX, -limits.x, limits.x),
    panY: clamp(orbit.panY, -limits.y, limits.y),
  };
}

/**
 * The same orbit, inside every limit. The azimuth is free: the garden turns all the way.
 * `closeUp` multiplies the zoom's maximum (`closeUpOf`).
 */
export function clampOrbit(orbit: Orbit, closeUp = 1): Orbit {
  const { elevation, zoom } = GARDEN_3D;
  return clampPan({
    ...orbit,
    elevation: clamp(orbit.elevation, elevation.min, elevation.max),
    zoom: clamp(orbit.zoom, zoom.min, zoom.max * closeUp),
  });
}

/** The spin speed after `elapsedMs` without a finger (radians per millisecond). */
export function decayVelocity(velocity: number, elapsedMs: number): number {
  return velocity * GARDEN_3D.spin.deceleration ** elapsedMs;
}

export function isSpinning(velocity: number): boolean {
  return Math.abs(velocity) >= GARDEN_3D.spin.restVelocity;
}

/** An angle brought into (-π, π]. */
function wrapAngle(angle: number): number {
  const wrapped = angle - TWO_PI * Math.floor((angle + Math.PI) / TWO_PI);
  return wrapped === -Math.PI ? Math.PI : wrapped;
}

/** Whether two orbits look the same: a whole turn is no turn. */
export function sameOrbit(a: Orbit, b: Orbit): boolean {
  const { epsilon } = GARDEN_3D.settle;
  return (
    Math.abs(wrapAngle(a.azimuth - b.azimuth)) < epsilon &&
    Math.abs(a.elevation - b.elevation) < epsilon &&
    Math.abs(a.zoom - b.zoom) < epsilon &&
    Math.abs(a.panX - b.panX) < epsilon &&
    Math.abs(a.panY - b.panY) < epsilon
  );
}

export function isOrbitDefault(orbit: Orbit): boolean {
  return sameOrbit(orbit, DEFAULT_ORBIT);
}

/**
 * One frame of the way from `orbit` to `target`, `elapsedMs` later: an exponential approach (no
 * bounce: nothing was thrown), by the shortest way round. Arrives exactly on `target`.
 */
export function approachOrbit(orbit: Orbit, target: Orbit, elapsedMs: number): Orbit {
  const keep = Math.exp(-elapsedMs / GARDEN_3D.settle.timeConstantMs);
  const towards = (from: number, to: number) => to + (from - to) * keep;
  // The target azimuth closest to the current one, so that the garden turns the short way.
  const nearTarget = orbit.azimuth + wrapAngle(target.azimuth - orbit.azimuth);
  const next: Orbit = {
    azimuth: towards(orbit.azimuth, nearTarget),
    elevation: towards(orbit.elevation, target.elevation),
    zoom: towards(orbit.zoom, target.zoom),
    panX: towards(orbit.panX, target.panX),
    panY: towards(orbit.panY, target.panY),
  };
  return sameOrbit(next, target) ? { ...target, azimuth: nearTarget } : next;
}

/**
 * How much of its width each edge of the view dissolves into the page, at this zoom (0 to
 * `edgeFade.width`, as a share of the view's smaller side). At rest the garden is the picture, whole,
 * and nothing fades; once zoomed, the garden is cut by the view, and the cut must not show as a line.
 */
export function edgeFadeWidth(zoom: number): number {
  const { width, fromZoom, fullAtZoom } = GARDEN_3D.edgeFade;
  const t = clamp((zoom - fromZoom) / (fullAtZoom - fromZoom), 0, 1);
  return width * t * t * (3 - 2 * t);
}
