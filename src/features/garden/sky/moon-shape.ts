/**
 * The moon's crescent, drawn as a crescent (D142, maquette « accueil v2 », état « Nuit
 * (21 h 30) »). Pure: a centre and the radius of the moon's face in, one SVG path out.
 *
 * Until D142 the crescent was carved by a disc of the sky's own top colour, laid over the moon at
 * 92 % — and that disc also lay over the moon's glow, where there was nothing to carve: on the
 * halo it read as a round dark stain. A crescent has no second disc: it is the lune between the
 * moon's edge and the edge of the shadow, and nothing is drawn where the shadow is.
 *
 * The shape is the region inside the face circle and outside the shadow circle
 * (`skyLightShapes.moonCrescent`), bounded by the major arc of the face and the arc of the shadow
 * that cuts through it.
 */

import { skyLightShapes } from '@/ui/sky-tokens';

export interface MoonCentre {
  readonly x: number;
  readonly y: number;
}

/** A number for an SVG path: three decimals are finer than a point of any screen. */
function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/**
 * The crescent of a moon whose face has radius `face` points, centred on `centre`. The shadow
 * that opens it comes from the top trailing side of the face, as the mockup draws it.
 */
export function moonCrescentPath(centre: MoonCentre, face: number): string {
  if (!(face > 0 && Number.isFinite(face))) {
    throw new RangeError(`A moon's face has a radius, not ${face}.`);
  }
  const { bite, shiftX, shiftY } = skyLightShapes.moonCrescent;
  const shadow = bite * face;
  const dx = shiftX * face;
  const dy = shiftY * face;
  const distance = Math.hypot(dx, dy);
  // The two circles must cross, or there is no crescent: the values are tokens, so this is a
  // promise of the tokens, kept here where it is read.
  if (!(distance > Math.abs(face - shadow) && distance < face + shadow)) {
    throw new RangeError(`A crescent needs a shadow that cuts the face, not one ${distance} away.`);
  }
  // Where the two circles cross: `along` from the centre towards the shadow, `across` beside it.
  const along = (distance * distance + face * face - shadow * shadow) / (2 * distance);
  const across = Math.sqrt(Math.max(0, face * face - along * along));
  const ux = dx / distance;
  const uy = dy / distance;
  const first = {
    x: centre.x + along * ux - across * uy,
    y: centre.y + along * uy + across * ux,
  };
  const second = {
    x: centre.x + along * ux + across * uy,
    y: centre.y + along * uy - across * ux,
  };
  // The face's arc goes the long way round, away from the shadow (`large` 1, the sweep of
  // growing angles); the shadow's arc comes back the short way, through the face (`large` 0,
  // the other sweep).
  return (
    `M ${round(first.x)} ${round(first.y)} ` +
    `A ${round(face)} ${round(face)} 0 1 1 ${round(second.x)} ${round(second.y)} ` +
    `A ${round(shadow)} ${round(shadow)} 0 0 0 ${round(first.x)} ${round(first.y)} Z`
  );
}
