/**
 * « L'eau d'abord » (D111, mockups of 5 December 2026 validated by the owner): the first page read
 * fills the basin; each of the ten pages after it takes the water a tenth further along the four
 * arms; at the eleventh, the first hizb is finished and the water touches the four ends. The rule
 * of the garden does not change (one element per hizb, grown page after page: `domain/garden`):
 * this is only how the first element shows itself. Pure numbers, shared by the 3D garden (the
 * water's shader), the wet earth around it and the tool that cuts the still pictures
 * (tools/garden-pictures/water-steps.py, which copies `waterDistance`).
 */

export const FIRST_WATER = {
  /** The pages of the first hizb (the mushaf's structure; checked by first-water.test.ts). */
  pages: 11,
  /**
   * The edge of the water is this soft, in metres: the water thins out over it instead of ending
   * on a hard line (it is an arrival, not a cut).
   */
  edge: 0.3,
  /**
   * The stone edges are laid this far ahead of the water, in metres: the bed is built before the
   * water enters it, and the stones around the basin are whole once the basin is full.
   */
  stoneLead: 0.5,
  /** The water coming back to a dry bed, and the first fill with Reduce Motion (a fade). */
  returnMs: 1100,
  reducedFadeMs: 300,
  /** With Reduce Motion the water arrives this long after the garden is in front again. */
  reducedDelayMs: 600,
} as const;

/** A reach past any garden: all the water shows. */
export const WATER_REACH_ALL = 1e6;

/** The water of an element, in metres from the garden's centre (`waterDistance`). */
export interface WaterExtent {
  /** The reach that covers the basin, the water nearest the centre. */
  readonly basin: number;
  /** The reach of the far ends. */
  readonly far: number;
}

function assertGrowth(growth: number): void {
  if (!(typeof growth === 'number' && growth >= 0 && growth <= 1)) {
    throw new RangeError(`First water: a growth is between 0 and 1, got ${growth}`);
  }
}

/**
 * How full the basin is and how far along the arms the water has come (each 0 to 1) once the
 * first hizb has grown `growth`: the first of its `pages` fills the basin, the others share the
 * arms equally.
 */
export function firstWaterOf(
  growth: number,
  pages: number = FIRST_WATER.pages,
): { readonly basin: number; readonly arms: number } {
  assertGrowth(growth);
  if (!(Number.isInteger(pages) && pages >= 2)) {
    throw new RangeError(`First water: a first hizb has at least two pages, got ${pages}`);
  }
  const read = growth * pages;
  // Whole pages are exact: 1/11 of a growth times 11 is one page, not a little less.
  const counted = Math.abs(read - Math.round(read)) < 1e-9 ? Math.round(read) : read;
  if (counted <= 1) return { basin: counted, arms: 0 };
  return { basin: 1, arms: Math.min(1, (counted - 1) / (pages - 1)) };
}

/**
 * How far from the centre the water shows, in metres, for `growth` of the first hizb. Everything
 * at growth 1: the element is then exactly as its stage draws it.
 */
export function reachOfGrowth(
  growth: number,
  extent: WaterExtent,
  pages: number = FIRST_WATER.pages,
): number {
  const { basin, arms } = firstWaterOf(growth, pages);
  if (arms >= 1) return WATER_REACH_ALL;
  return extent.basin * basin + (extent.far - extent.basin) * arms;
}

/**
 * The distance the water is revealed by, from the garden's centre, in metres: along an arm it is
 * the distance along the arm; in the basin its lines of equal distance are squares with round
 * corners, so that the water wells up as a rounded pool and fills a square basin without
 * spilling far into the arms (a circle would). The shader computes the same (`WATER_DISTANCE_GLSL`).
 */
export function waterDistance(x: number, z: number): number {
  const x2 = x * x;
  const z2 = z * z;
  return Math.sqrt(Math.sqrt(x2 * x2 + z2 * z2));
}

/** `waterDistance` in the shaders: `p` is the place on the ground, in metres. */
export const WATER_DISTANCE_GLSL = `float waterDistance( vec2 p ) {
  vec2 p2 = p * p;
  return sqrt( sqrt( dot( p2, p2 ) ) );
}`;
