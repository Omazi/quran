import { starPolygonPath } from './components/reciter-seal';
import { colorRoles, recitationShapes as S } from './tokens';

/** Two decimals: enough for a picture of 600 pixels, stable from one build to the next. */
const round = (value: number) => Number(value.toFixed(2));

/**
 * The seal of a reciter on the deep water, as a standalone SVG: the picture of the lock screen
 * (playing-audio.md: the system's Now Playing shows the artwork of what plays). The same drawing
 * as `ReciterSeal` with `ground="deep"` (star, inner star, rings, dot, light from above), with two
 * differences: the deep water fills the square to its edges, because iOS rounds the artwork's
 * corners itself, and the colours are fixed (the lock screen does not follow the app's look; the
 * deep water is the same in light and dark). Written to `assets/recitations/seals/` by the test of
 * the artwork, turned into PNG by `tools/recitation-assets/build.mjs`.
 */
export function reciterSealArtworkSvg(points: number, step: number): string {
  const view = S.sealView;
  const px = S.artworkPixels;
  const star = starPolygonPath(points, step, S.sealStar);
  const inner = starPolygonPath(points, Math.max(2, step - 1), S.sealInnerStar, Math.PI / points);
  const c = {
    water: colorRoles.water.light,
    deep: colorRoles.deep.light,
    deep2: colorRoles.deep2.light,
    strong: colorRoles.goldLight.light,
    fine: colorRoles.goldB.light,
  };
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="${-view} ${-view} ${view * 2} ${view * 2}">`,
    '<defs>',
    `<radialGradient id="light" cx="0" cy="${round(view * S.sealLight.deepY)}" r="${round(view * S.sealLight.reach)}" gradientUnits="userSpaceOnUse">`,
    `<stop offset="0" stop-color="${c.water}"/>`,
    `<stop offset="${S.sealLight.deepMiddle}" stop-color="${c.deep}"/>`,
    `<stop offset="1" stop-color="${c.deep2}"/>`,
    '</radialGradient>',
    '</defs>',
    `<rect x="${-view}" y="${-view}" width="${view * 2}" height="${view * 2}" fill="url(#light)"/>`,
    `<g transform="scale(${S.deepSealScale})" fill="none" stroke-linejoin="round">`,
    `<circle r="${S.sealRing}" stroke="${c.strong}" stroke-width="${S.sealStroke.ring}" opacity="${S.sealRingOpacity}"/>`,
    `<circle r="${S.sealRingInner}" stroke="${c.strong}" stroke-width="${S.sealStroke.ringInner}" stroke-dasharray="${S.sealRingDash.join(' ')}" stroke-linecap="round" opacity="${S.sealRingInnerOpacity}"/>`,
    `<path d="${star}" stroke="${c.strong}" stroke-width="${S.sealStroke.deepStar}"/>`,
    `<path d="${inner}" stroke="${c.fine}" stroke-width="${S.sealStroke.innerStar}"/>`,
    `<circle r="${S.sealDot}" fill="${c.strong}"/>`,
    '</g>',
    '</svg>',
    '',
  ].join('\n');
}
