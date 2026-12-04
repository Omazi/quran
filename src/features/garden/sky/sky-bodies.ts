/**
 * The sun and the moon of the home sky, where and how visible (maquette-wow, `js/sky.js` and
 * `.sky-sun`, `.sky-moon`, validated on 27 November 2026). They change once a minute with the
 * hour, like the gradient, so they are drawn with it, under the garden, by the interface and not
 * by the 3D engine: they are there even while the still picture stands in for the 3D garden.
 * Pure: a sky in, two lights out.
 */

import { skyEnrichment } from '@/ui/sky-tokens';

import { SUN_ARC, type SkyState } from './sky-state';

/** The mockup's sizes, in points: the sun's quad and the moon's (`.sky-sun`, `.sky-moon`). */
export const SKY_BODIES = {
  sun: { size: 360 },
  moon: { size: 200 },
  /** Below this, a light does not show: it is not drawn. */
  minOpacity: 0.003,
  /** The night dims the sun this much at most (`.sky-sun` opacity). */
  nightDim: 0.8,
} as const;

export interface SkyBody {
  /** Centre, in points from the top start corner of the screen. */
  readonly center: { readonly x: number; readonly y: number };
  /** Side of the square the light is drawn in, in points. */
  readonly size: number;
  readonly opacity: number;
}

export interface SunBody extends SkyBody {
  /** The warm halo: white high in the sky, the horizon's colour when low. */
  readonly tint: string;
  /** The radius of the wide halo around the disc, in points (ui-award `.sun i`, D88). */
  readonly halo: number;
}

export interface MoonBody extends SkyBody {
  /** The colour of the shadow that makes the crescent: the sky's own top. */
  readonly shadow: string;
}

export interface SkyBodies {
  readonly sun: SunBody | null;
  readonly moon: MoonBody | null;
}

export interface SkyBodiesOptions {
  /**
   * The highest the sun's centre may climb, in points from the top of the view: the home keeps it
   * under its title and the friend line (rapport ui-complet 4.1 to 4.11: « le soleil hors du
   * titre »). The arc is lowered, not cut: it rises from the same horizon, its top at this line,
   * so the sun still crosses the sky smoothly with the hour. Absent: the mockup's arc.
   */
  readonly sunApex?: number;
  /**
   * Where the sun and the moon stand, in points, whatever the hour (the home sky of the audit A à
   * Z, `homeSkyBodyCentre`): only their light follows the hour. Absent: the mockup's arc.
   */
  readonly centre?: { readonly x: number; readonly y: number };
}

/**
 * The height of the sun's centre on an arc whose top is lowered to `apex` (points), from the
 * mockup's arc (`sky.sun.y`, a share of the view's height). Pure.
 */
export function loweredSunY(sunY: number, height: number, apex: number | undefined): number {
  const y = sunY * height;
  if (apex === undefined) return y;
  const horizon = SUN_ARC.horizon * height;
  const top = SUN_ARC.top * height;
  // Already below the line, or a horizon above it (a tiny view): the mockup's place.
  if (apex <= top || horizon <= apex) return Math.max(y, Math.min(apex, horizon));
  // The same share of the way up, on the shorter arc.
  const rise = (horizon - y) / (horizon - top);
  return horizon - rise * (horizon - apex);
}

export function skyBodiesOf(
  sky: SkyState,
  view: { readonly width: number; readonly height: number },
  options: SkyBodiesOptions = {},
): SkyBodies {
  const sunOpacity = sky.sun.on * (1 - sky.night * SKY_BODIES.nightDim);
  const moonOpacity = sky.moon.on * sky.night;
  return {
    sun:
      sunOpacity > SKY_BODIES.minOpacity
        ? {
            center: options.centre ?? {
              x: sky.sun.x * view.width,
              y: loweredSunY(sky.sun.y, view.height, options.sunApex),
            },
            size: SKY_BODIES.sun.size,
            opacity: sunOpacity,
            tint: sky.sunTint,
            halo: skyEnrichment.halo.reach * sky.sunHalo,
          }
        : null,
    moon:
      moonOpacity > SKY_BODIES.minOpacity
        ? {
            center: options.centre ?? { x: sky.moon.x * view.width, y: sky.moon.y * view.height },
            size: SKY_BODIES.moon.size,
            opacity: moonOpacity,
            shadow: sky.top,
          }
        : null,
  };
}
