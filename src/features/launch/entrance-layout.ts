/**
 * Where the pieces of the entrance stand on this screen (D149): the name's box, the jim's dot it
 * lets go, and the descent onto the garden at rest — the island's still picture growing about its
 * centre, its basin where the drop falls, the horizon coming down. Pure: the window and the
 * landing in, points out; the per-frame functions are worklets.
 */
import { ENTRANCE } from './config';
import type { LaunchLanding, WindowPoint } from './launch-session';
import { LAUNCH_MARK } from './mark-geometry';

/** The jim's dot (`LAUNCH_MARK.drops[2]`) on the mark's canvas: where the drop lets go. */
const JIM_DOT = { x: 760, y: 820 };

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface EntranceLayout {
  readonly width: number;
  readonly height: number;
  /** The name's square box. */
  readonly name: Box;
  /** The jim's dot on the screen: where the fall starts. */
  readonly jim: WindowPoint;
  /** The still picture of the garden at rest; null when no screen said where it rests. */
  readonly picture: Box | null;
  /** The centre of that picture at rest: the island grows about it. */
  readonly centre: WindowPoint;
  /** The basin at rest: where the drop lands, the splash, the start of the canals. */
  readonly basin: WindowPoint;
  readonly canals: readonly WindowPoint[];
  /** The horizon at the start of the descent and at rest, from the top of the window. */
  readonly horizonFrom: number;
  readonly horizonAt: number;
  /** How far the island's centre comes up during the descent, in points. */
  readonly lift: number;
}

/** The layout of the entrance on a window of `width` × `height`, landing on `landing`. */
export function entranceLayout(
  width: number,
  height: number,
  landing: LaunchLanding | null,
): EntranceLayout {
  if (!(width > 0 && height > 0)) {
    throw new RangeError(`The entrance needs a window with a size, not ${width} × ${height}.`);
  }
  const { name, descent, rest } = ENTRANCE;
  const side = name.size * width;
  const box: Box = {
    x: width / 2 - side / 2,
    y: name.centreY * height - side / 2,
    width: side,
    height: side,
  };
  const { x: vx, y: vy, size: vs } = LAUNCH_MARK.viewBox;
  const jim = {
    x: box.x + ((JIM_DOT.x - vx) / vs) * side,
    y: box.y + ((JIM_DOT.y - vy) / vs) * side,
  };
  const picture = landing?.pictureRect ?? null;
  // With no garden at rest to land on, the descent comes down onto the middle of the screen.
  const centre =
    picture === null
      ? { x: width / 2, y: rest.centreY * height }
      : { x: picture.x + picture.width / 2, y: picture.y + picture.height / 2 };
  return {
    width,
    height,
    name: box,
    jim,
    picture,
    centre,
    basin: landing?.basin ?? centre,
    canals: landing?.canals ?? [],
    horizonFrom: descent.horizon * height,
    horizonAt: landing?.horizonY ?? rest.horizon * height,
    lift: descent.lift * height,
  };
}

/** Where the basin is at this point of the descent: it grows with the island about its centre. */
export function basinAt(layout: EntranceLayout, scale: number, descent: number): WindowPoint {
  'worklet';
  const { centre, basin, lift } = layout;
  return {
    x: centre.x + (basin.x - centre.x) * scale,
    y: centre.y + lift * (1 - descent) + (basin.y - centre.y) * scale,
  };
}

/** Where the falling drop is: across in ease-in-out, down with gravity (ease-in), onto the basin. */
export function dropAt(
  layout: EntranceLayout,
  fall: number,
  scale: number,
  descent: number,
): WindowPoint {
  'worklet';
  const target = basinAt(layout, scale, descent);
  const across = fall < 0.5 ? 4 * fall ** 3 : 1 - (-2 * fall + 2) ** 3 / 2;
  return {
    x: layout.jim.x + (target.x - layout.jim.x) * across,
    y: layout.jim.y + (target.y - layout.jim.y) * fall * fall,
  };
}

/** The horizon at this point of the descent (`EntranceFrame.horizon`, 0 to 1). */
export function horizonAt(layout: EntranceLayout, horizon: number): number {
  'worklet';
  return layout.horizonFrom + (layout.horizonAt - layout.horizonFrom) * horizon;
}
