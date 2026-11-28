/**
 * The sun and the moon of the home sky, where and how visible (maquette-wow, `js/sky.js` and
 * `.sky-sun`, `.sky-moon`, validated on 27 November 2026). They change once a minute with the
 * hour, like the gradient, so they are drawn with it, under the garden, by the interface and not
 * by the 3D engine: they are there even while the still picture stands in for the 3D garden.
 * Pure: a sky in, two lights out.
 */

import type { SkyState } from './sky-state';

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
}

export interface MoonBody extends SkyBody {
  /** The colour of the shadow that makes the crescent: the sky's own top. */
  readonly shadow: string;
}

export interface SkyBodies {
  readonly sun: SunBody | null;
  readonly moon: MoonBody | null;
}

export function skyBodiesOf(
  sky: SkyState,
  view: { readonly width: number; readonly height: number },
): SkyBodies {
  const sunOpacity = sky.sun.on * (1 - sky.night * SKY_BODIES.nightDim);
  const moonOpacity = sky.moon.on * sky.night;
  return {
    sun:
      sunOpacity > SKY_BODIES.minOpacity
        ? {
            center: { x: sky.sun.x * view.width, y: sky.sun.y * view.height },
            size: SKY_BODIES.sun.size,
            opacity: sunOpacity,
            tint: sky.sunTint,
          }
        : null,
    moon:
      moonOpacity > SKY_BODIES.minOpacity
        ? {
            center: { x: sky.moon.x * view.width, y: sky.moon.y * view.height },
            size: SKY_BODIES.moon.size,
            opacity: moonOpacity,
            shadow: sky.top,
          }
        : null,
  };
}
