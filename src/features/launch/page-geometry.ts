/**
 * « La page enluminée » (D140): the illuminated page of the launch, drawn once for a screen, as the
 * validated mockup draws it at level 2 (gen/accueil-v2/proto/lancement3.js: `R`, the scalloped
 * rim, the rays, the band and its interlace, the star, the page's rule and its fleurons). Pure: the
 * overlay turns these strings into vectors once, nothing here is computed again at each frame but
 * the edge of the water (`wetEdgePath`, a worklet).
 */
import { launchPage } from '@/ui';

import { DOT_CENTRES, JEEM_DOT } from './launch-ink';
import { TIMELINES } from './launch-timeline';
import { LAUNCH_MARK } from './mark-geometry';

const M = launchPage.medallion;
const F = launchPage.frame;
const D = launchPage.design;
const EDGE = launchPage.wetEdge;

export interface PageRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** The radius of its rounded corners, in points. */
  readonly corner: number;
}

export interface PageLayout {
  /** The mockup's lengths are multiplied by this (1 on its iPhone, 0.9 on its small screen). */
  readonly scale: number;
  /** A short screen, with square corners (an iPhone with a Home button). */
  readonly isCompact: boolean;
  readonly width: number;
  readonly height: number;
  /** The heart of the medallion. */
  readonly centre: { readonly x: number; readonly y: number };
  /** The box the name is drawn in (the icon's canvas cropped to `LAUNCH_MARK.viewBox`). */
  readonly name: { readonly left: number; readonly top: number; readonly side: number };
  /** Where the drop hangs (the jim's dot) and where it lands: the water opens there. */
  readonly drop: { readonly x: number; readonly y: number };
  readonly impact: { readonly x: number; readonly y: number };
  /** How big the opening must grow to pass every corner of the screen (`wetEdgePath`). */
  readonly reach: number;
  readonly medallion: {
    readonly rays: readonly {
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      isLong: boolean;
    }[];
    readonly rayTips: readonly { x: number; y: number; size: number }[];
    /** The scalloped rim: sixteen quadratic lobes. */
    readonly rim: string;
    /** The band of water: its middle radius and its width; `inner` is its inner edge. */
    readonly band: { readonly middle: number; readonly width: number; readonly inner: number };
    /** The two gold ribbons that cross sixteen times in the band. */
    readonly ribbons: readonly string[];
    /** The small beads of the field's colour where the ribbons part. */
    readonly beads: readonly { x: number; y: number; size: number }[];
    /** The star of the mushaf, its outer and its inner line (SVG polygon points). */
    readonly starOuter: string;
    readonly starInner: string;
    /** The circle of the field inside the star, around the name. */
    readonly heart: number;
  };
  readonly frame: {
    readonly outer: PageRect;
    readonly inner: PageRect;
    /** The fleurons: their centre, and the points of their eight-pointed star around (0, 0). */
    readonly fleurons: readonly { x: number; y: number }[];
    readonly fleuron: string;
  };
}

const round = (value: number) => Math.round(value * 100) / 100;
const pair = (x: number, y: number) => `${round(x)},${round(y)}`;

/** The points of an eight-pointed star (16 corners) of radius `outer` around (cx, cy). */
function starPoints(cx: number, cy: number, outer: number): string {
  const points: string[] = [];
  for (let i = 0; i < 16; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 8;
    const r = i % 2 === 1 ? outer * M.starInner : outer;
    points.push(pair(cx + r * Math.cos(a), cy + r * Math.sin(a)));
  }
  return points.join(' ');
}

/** The mockup's iPhone shrunk to fit a narrower or shorter screen, never grown. */
export function scaleFor(width: number, height: number): number {
  const byWidth = width / D.width;
  const byHeight = height < D.compactHeight ? height / (D.compactHeight + 1) : 1;
  return Math.max(D.smallestScale, Math.min(1, byWidth, byHeight));
}

/** The whole page for a screen of `width` × `height` points. */
export function pageLayout(width: number, height: number): PageLayout {
  const isCompact = height < D.compactHeight;
  const S = scaleFor(width, height);
  const cx = width / 2;
  const cy = height * (isCompact ? launchPage.centreShare.compact : launchPage.centreShare.tall);
  const pol = (r: number, a: number) => [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;

  // The name, its middle (leaf included) at the heart, a little low (the mockup's `ox`, `oy`).
  const side = launchPage.name.width * S;
  const unit = side / LAUNCH_MARK.viewBox.size;
  const left = cx - (launchPage.name.middle.x - LAUNCH_MARK.viewBox.x) * unit;
  const top =
    cy - (launchPage.name.middle.y - LAUNCH_MARK.viewBox.y) * unit + launchPage.name.lower * S;
  const dot = DOT_CENTRES[JEEM_DOT] ?? { x: 0, y: 0 };
  const drop = {
    x: left + (dot.x - LAUNCH_MARK.viewBox.x) * unit,
    y: top + (dot.y - LAUNCH_MARK.viewBox.y) * unit,
  };
  // Both forms, and the threshold, let it fall the same height.
  const impact = { x: drop.x, y: drop.y + TIMELINES.full.fall * S };

  // The rays: thin lines of the water's blue, a gold drop at the tip of every other.
  const rays: { x1: number; y1: number; x2: number; y2: number; isLong: boolean }[] = [];
  const rayTips: { x: number; y: number; size: number }[] = [];
  for (let i = 0; i < M.rayCount; i += 1) {
    const a = (i / M.rayCount) * 2 * Math.PI - Math.PI / 2;
    const isLong = i % 2 === 0;
    const [x1, y1] = pol((M.rim + M.rayFrom) * S, a);
    const [x2, y2] = pol((M.rays - (isLong ? 0 : M.rayShort)) * S, a);
    rays.push({ x1: round(x1), y1: round(y1), x2: round(x2), y2: round(y2), isLong });
    if (isLong) {
      const [x, y] = pol((M.rays + M.rayTip.out) * S, a);
      rayTips.push({ x: round(x), y: round(y), size: M.rayTip.size * S });
    }
  }

  // The rim: sixteen lobes, each a quadratic curve bulging out between two points of a circle.
  let rim = '';
  for (let i = 0; i < M.lobes; i += 1) {
    const a0 = (i / M.lobes) * 2 * Math.PI - Math.PI / 2;
    const a1 = ((i + 1) / M.lobes) * 2 * Math.PI - Math.PI / 2;
    const [x0, y0] = pol((M.rimIn + M.lobeIn) * S, a0);
    const [x1, y1] = pol((M.rimIn + M.lobeIn) * S, a1);
    const [xc, yc] = pol((M.rim + M.lobeOut) * S, (a0 + a1) / 2);
    if (i === 0) rim += `M${pair(x0, y0)} `;
    rim += `Q${pair(xc, yc)} ${pair(x1, y1)} `;
  }
  rim += 'Z';

  // The band and its interlace: two ribbons waving across its middle, half a wave apart.
  const middle = ((M.rimIn + M.band) / 2) * S;
  const bandWidth = (M.rimIn - M.band) * S;
  const amplitude = bandWidth * M.ribbonAmplitude;
  const ribbons = [0, Math.PI].map((phase) => {
    let d = '';
    for (let s = 0; s <= M.ribbonSteps; s += 1) {
      const a = (s / M.ribbonSteps) * 2 * Math.PI;
      const r = middle + amplitude * Math.sin(M.ribbonCrossings * a + phase);
      const [x, y] = pol(r, a);
      d += `${s === 0 ? 'M' : 'L'}${pair(x, y)}`;
    }
    return `${d}Z`;
  });
  const beads: { x: number; y: number; size: number }[] = [];
  for (let i = 0; i < M.ribbonCrossings; i += 1) {
    const a =
      ((i + 0.5) / M.ribbonCrossings) * 2 * Math.PI - Math.PI / 2 + Math.PI / M.ribbonCrossings;
    const [x, y] = pol(middle, a);
    beads.push({ x: round(x), y: round(y), size: M.beadSize * S });
  }

  // The page's rule: rounded with the screen, square on the small screen.
  const inset = isCompact ? F.inset.compact : F.inset.tall;
  const corner = isCompact ? F.corner.compact : F.corner.tall;
  const outer: PageRect = {
    x: inset,
    y: inset,
    width: width - 2 * inset,
    height: height - 2 * inset,
    corner,
  };
  const step = F.band + 2;
  const inner: PageRect = {
    x: inset + step,
    y: inset + step,
    width: width - 2 * inset - 2 * step,
    height: height - 2 * inset - 2 * step,
    corner: Math.max(0, corner - step),
  };
  const mid = inset + F.band / 2 + 1;

  return {
    scale: S,
    isCompact,
    width,
    height,
    centre: { x: cx, y: cy },
    name: { left, top, side },
    drop,
    impact,
    reach: reachFrom(impact, width, height),
    medallion: {
      rays,
      rayTips,
      rim,
      band: { middle, width: bandWidth, inner: M.band * S },
      ribbons,
      beads,
      starOuter: starPoints(cx, cy, (M.star - M.starOuterLine.inset) * S),
      starInner: starPoints(cx, cy, (M.star - M.starInnerLine.inset) * S),
      heart: M.star * M.heart * S,
    },
    frame: {
      outer,
      inner,
      fleurons: [
        { x: width / 2, y: mid },
        { x: width / 2, y: height - mid },
        { x: mid, y: height / 2 },
        { x: width - mid, y: height / 2 },
      ],
      fleuron: starPoints(0, 0, F.fleuron),
    },
  };
}

// --- the edge of the water -----------------------------------------------------------------

const SHAPE = launchPage.wetShape;
const HARMONICS = SHAPE.harmonics.map(([waves, share, phase]) => [waves, share, phase] as const);
/** The deepest the edge goes inside its ellipse: the waves all at their lowest. */
const LEAST = 1 - HARMONICS.reduce((sum, [, share]) => sum + share, 0);

/** How big the edge's ellipse must grow (its half width) so that the whole edge passes every corner. */
function reachFrom(at: { x: number; y: number }, width: number, height: number): number {
  const corners = [
    [0, 0],
    [width, 0],
    [0, height],
    [width, height],
  ] as const;
  const farthest = Math.max(
    ...corners.map(([x, y]) => Math.hypot(x - at.x, (y - at.y) * SHAPE.aspect)),
  );
  return farthest / LEAST + SHAPE.margin;
}

/** How far the edge's ellipse has grown (its half width, in points) at an opening `front`. */
export function wetEdgeRadius(front: number, reach: number): number {
  'worklet';
  if (front <= 0) return 0;
  return SHAPE.from + (reach - SHAPE.from) * Math.pow(front, SHAPE.growth);
}

/**
 * How wide the soft band of the edge is at that size, in points: the share of the opening the
 * mockup's veil takes to go from clear water to whole paper, capped so that the page clears at the
 * end without leaving a vignette around the screen.
 */
export function wetEdgeBand(radius: number): number {
  'worklet';
  return Math.min(EDGE.band.share * radius, EDGE.band.max);
}

/**
 * The edge of the water at an opening `front` (0 to 1): a closed curve around the impact, an
 * ellipse wider than tall made irregular by the paper's waves, which creep a little as it spreads.
 * Drawn as a smooth curve through `SHAPE.points` points (Catmull-Rom as cubic Béziers). Empty
 * before the drop lands. Computed at each frame on the UI thread.
 */
export function wetEdgePath(
  front: number,
  at: { readonly x: number; readonly y: number },
  reach: number,
): string {
  'worklet';
  if (front <= 0) return '';
  const count = SHAPE.points;
  const radius = wetEdgeRadius(front, reach);
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * 2 * Math.PI;
    let wave = 1;
    for (let k = 0; k < HARMONICS.length; k += 1) {
      const harmonic = HARMONICS[k]!;
      const drift = (k % 2 === 0 ? 1 : -1) * SHAPE.creep * front;
      wave += harmonic[1] * Math.sin(harmonic[0] * a + harmonic[2] + drift);
    }
    xs.push(at.x + radius * wave * Math.cos(a));
    ys.push(at.y + (radius * wave * Math.sin(a)) / SHAPE.aspect);
  }
  const f = (value: number) => Math.round(value * 10) / 10;
  let d = `M${f(xs[0]!)},${f(ys[0]!)}`;
  for (let i = 0; i < count; i += 1) {
    const p0 = (i - 1 + count) % count;
    const p2 = (i + 1) % count;
    const p3 = (i + 2) % count;
    const c1x = xs[i]! + (xs[p2]! - xs[p0]!) / 6;
    const c1y = ys[i]! + (ys[p2]! - ys[p0]!) / 6;
    const c2x = xs[p2]! - (xs[p3]! - xs[i]!) / 6;
    const c2y = ys[p2]! - (ys[p3]! - ys[i]!) / 6;
    d += `C${f(c1x)},${f(c1y)} ${f(c2x)},${f(c2y)} ${f(xs[p2]!)},${f(ys[p2]!)}`;
  }
  return `${d}Z`;
}
