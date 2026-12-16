/**
 * Le lit du lac (D165, maquette « sol-nuit », direction A, validée le 15 décembre 2026) : quand
 * l'eau n'est pas là, on voit le fond du lac. Une description pure, la même pour le sol 3D et pour
 * le sol dessiné à plat avant lui.
 */
import { lakeColors } from '@/ui/sky-tokens';

import { mixHex, relativeLuminance, skyStateAt, type SkyState } from '../../sky/sky-state';
import { BED_LIGHT, BED_RELIEF } from '../bed-relief.generated';
import { DEFAULT_ORBIT } from '../camera-rig';
import { GARDEN_3D } from '../config';
import {
  bedColorAt,
  bedGlowAt,
  bedLookOf,
  bedProfile,
  bedProfileAt,
  bedSceneOf,
  contactAt,
  decodeRelief,
  groundToScreen,
  oklchOf,
  skyColorAt,
  tileAxes,
} from '../ground-bed';
import { landingPoints } from '../launch-landing';
import { projectGardenPoint } from '../project-point';
import { stageFrameFor } from '../stage-frame';

const VIEW = { width: 390, height: 844 };
const ROOM = { top: 150, bottom: 684 };
const NIGHT = skyStateAt(21.5);
const DAY = skyStateAt(10);

function frameOf(framing: 'island' | 'close' = 'island') {
  return stageFrameFor(VIEW, ROOM, { framing });
}

describe('bedLookOf', () => {
  it('rend la nuit de la maquette : terre nue #191729 près de nous, #242139 à l’horizon', () => {
    const look = bedLookOf('bare', NIGHT, '#000000');
    expect(look.near).toBe('#191729');
    expect(look.far).toBe('#242139');
  });

  it('rend la terre sèche de nuit #15142A → #201F3A, la lueur #7F8CCB à 14 %', () => {
    const look = bedLookOf('dry', NIGHT, '#000000');
    expect(look.near).toBe('#15142a');
    expect(look.far).toBe('#201f3a');
    expect(look.glow).toBe('#7f8ccb');
    expect(look.glowOpacity).toBeCloseTo(0.14, 5);
  });

  it('garde au sable sa couleur le jour', () => {
    const look = bedLookOf('bare', DAY, '#000000');
    expect(look.near).toBe('#c9ae86');
    expect(look.far).toBe('#dccaa6');
  });

  it('est plus sombre que le ciel à l’horizon, de nuit', () => {
    for (const kind of ['bare', 'dry'] as const) {
      const look = bedLookOf(kind, NIGHT, '#000000');
      expect(relativeLuminance(look.far)).toBeLessThan(relativeLuminance(NIGHT.low));
    }
  });

  it('prend la brume qu’on lui donne : la couleur du ciel à l’horizon', () => {
    const haze = skyColorAt(NIGHT, 260, VIEW.height);
    expect(bedLookOf('bare', NIGHT, haze).haze).toBe(haze);
  });

  it('ne passe jamais par une boue brune, à aucune heure : sombre, il reste de la famille du ciel', () => {
    // Brun : une teinte chaude (entre 25° et 100° en OKLCH) sur une couleur sombre et assez colorée.
    for (const kind of ['bare', 'dry'] as const) {
      for (let hour = 0; hour < 24; hour += 0.05) {
        const look = bedLookOf(kind, skyStateAt(hour), '#000000');
        for (const colour of [look.near, look.far]) {
          const { l, c, h } = oklchOf(colour);
          const isBrown = l < 0.62 && c > 0.025 && h > 25 && h < 100;
          if (isBrown) throw new Error(`${kind} à ${hour.toFixed(2)} h : ${colour} est brun`);
        }
      }
    }
  });

  it('ne change jamais beaucoup plus vite que le ciel sous lequel il est : pas de saut', () => {
    // Le ciel change vite à l'aube et au crépuscule ; le lit le suit. Son pied va du sable (0,42)
    // à l'indigo (0,01), plus loin que le haut du ciel (0,29 à 0,02), et doit être sombre quand
    // les mots du pied deviennent clairs : il va au plus deux fois le pas du ciel.
    const step = (a: string, b: string) => Math.abs(relativeLuminance(a) - relativeLuminance(b));
    let widestSky = 0;
    let sky = skyStateAt(0);
    for (let hour = 1 / 60; hour < 24; hour += 1 / 60) {
      const next = skyStateAt(hour);
      for (const key of ['top', 'mid', 'low'] as const) {
        widestSky = Math.max(widestSky, step(next[key], sky[key]));
      }
      sky = next;
    }
    for (const kind of ['bare', 'dry'] as const) {
      let before = bedLookOf(kind, skyStateAt(0), '#000000');
      for (let hour = 1 / 60; hour < 24; hour += 1 / 60) {
        const look = bedLookOf(kind, skyStateAt(hour), '#000000');
        for (const key of ['near', 'far', 'light', 'shade'] as const) {
          expect(step(look[key], before[key])).toBeLessThanOrEqual(2 * widestSky);
        }
        before = look;
      }
    }
  });

  it('au coucher, rejoint les tons de l’heure : le loin vers le milieu du ciel, la lumière vers son bas', () => {
    const sky = skyStateAt(18.2);
    const look = bedLookOf('bare', sky, '#000000');
    const night = lakeColors.bed.night.bare;
    // Ni le sable du jour ni l'indigo de la nuit seuls : le loin a la chaleur rose du ciel.
    const warmth = (hex: string) =>
      oklchOf(hex).c * Math.cos(((oklchOf(hex).h - 0) * Math.PI) / 180);
    expect(warmth(look.far)).toBeGreaterThan(warmth(night.far));
    expect(oklchOf(look.near).l).toBeLessThan(oklchOf(lakeColors.bed.day.bare.near).l);
  });

  it('refuse une terre qui n’en est pas une', () => {
    expect(() => bedLookOf('lake' as never, NIGHT, '#000000')).toThrow(RangeError);
  });
});

describe('skyColorAt', () => {
  it('suit le dégradé du ciel de l’écran (0, 46, 82 et 100 %) et sa brume de l’horizon', () => {
    const sky: SkyState = { ...NIGHT, hazeAlpha: 0 };
    expect(skyColorAt(sky, 0, 844)).toBe(sky.top);
    expect(skyColorAt(sky, 0.46 * 844, 844)).toBe(sky.mid);
    expect(skyColorAt(sky, 0.82 * 844, 844)).toBe(sky.low);
    expect(skyColorAt(sky, 0.64 * 844, 844)).toBe(mixHex(sky.mid, sky.low, 0.5));
  });

  it('éclaircit vers la brume du ciel 3D là où elle est (de 50 % à 86 % de la hauteur)', () => {
    const plain = skyColorAt({ ...DAY, hazeAlpha: 0 }, 0.7 * 844, 844);
    const hazy = skyColorAt(DAY, 0.7 * 844, 844);
    expect(hazy).not.toBe(plain);
    expect(skyColorAt(DAY, 0.3 * 844, 844)).toBe(
      skyColorAt({ ...DAY, hazeAlpha: 0 }, 0.3 * 844, 844),
    );
  });
});

describe('bedProfile', () => {
  const look = bedLookOf('bare', NIGHT, '#2a2b4c');
  const depth = 600;
  const { melt, haze, hazeAmount, reliefFar } = GARDEN_3D.lake.bed;

  it('sort du ciel à l’horizon : transparent à l’horizon, entier `melt` points plus bas', () => {
    expect(bedProfileAt(look, depth, 0).alpha).toBe(0);
    expect(bedProfileAt(look, depth, melt).alpha).toBe(1);
  });

  it('se fond dans la brume à l’horizon, plus du tout `haze` points plus bas', () => {
    expect(bedProfileAt(look, depth, 0).haze).toBeCloseTo(hazeAmount, 5);
    expect(bedProfileAt(look, depth, haze).haze).toBe(0);
  });

  it('va de sa couleur lointaine à sa couleur proche, la matière s’effaçant au loin', () => {
    expect(bedProfileAt(look, depth, 0).base).toBe(look.far);
    expect(bedProfileAt(look, depth, depth).base).toBe(look.near);
    expect(bedProfileAt(look, depth, 0).relief).toBeCloseTo(1 - reliefFar, 5);
    expect(bedProfileAt(look, depth, depth).relief).toBe(1);
  });

  it('se décrit en arrêts qui suivent la règle, pour un dégradé', () => {
    const stops = bedProfile(look, depth, 24);
    expect(stops[0]?.at).toBe(0);
    expect(stops[stops.length - 1]?.at).toBe(depth);
    for (const stop of stops) {
      expect(stop).toEqual({ at: stop.at, ...bedProfileAt(look, depth, stop.at) });
    }
  });
});

describe('la matière', () => {
  it('lit la texture de chaque terre, au plus 512 × 512, telle que le script l’a faite', () => {
    for (const kind of ['bare', 'dry'] as const) {
      const tile = BED_RELIEF[kind];
      expect(tile.size).toBeLessThanOrEqual(512);
      expect(decodeRelief(tile)).toHaveLength(tile.size * tile.size);
    }
  });

  it('prend la lumière de la lune du côté que dit la configuration', () => {
    const lean = GARDEN_3D.lake.bed.lean;
    expect(BED_LIGHT[0]).toBeCloseTo(1 / Math.hypot(1, lean), 5);
    expect(BED_LIGHT[1]).toBeCloseTo(lean / Math.hypot(1, lean), 5);
  });
});

describe('groundToScreen', () => {
  it('pose une tuile du lit exactement où la caméra au repos voit le sol', () => {
    const frame = frameOf();
    const { right, away } = tileAxes();
    const affine = groundToScreen(frame, VIEW, 1);
    for (const [u, v] of [
      [0, 0],
      [3, -2],
      [-7.5, 11],
    ] as const) {
      const x = right[0] * u + away[0] * v;
      const z = right[1] * u + away[1] * v;
      const p = projectGardenPoint(DEFAULT_ORBIT, frame, VIEW, [x, GARDEN_3D.lake.earthY, z]);
      expect(affine.a * u + affine.c * v + affine.e).toBeCloseTo(p.x, 6);
      expect(affine.b * u + affine.d * v + affine.f).toBeCloseTo(p.y, 6);
    }
  });

  it('va vers la droite de l’écran avec la droite de la tuile, et le loin monte', () => {
    const affine = groundToScreen(frameOf(), VIEW, 1);
    expect(affine.a).toBeGreaterThan(0);
    expect(affine.d).toBeLessThan(0);
    expect(Math.abs(affine.b)).toBeLessThan(1e-9);
    expect(Math.abs(affine.c)).toBeLessThan(1e-9);
  });

  it('met la tuile en miroir quand la lune est à gauche (l’arabe)', () => {
    const right = groundToScreen(frameOf(), VIEW, 1);
    const left = groundToScreen(frameOf(), VIEW, -1);
    expect(left.a).toBeCloseTo(-right.a, 9);
    expect(left.d).toBeCloseTo(right.d, 9);
  });
});

describe('la lueur et l’ombre de l’île', () => {
  it('éclaire le sol sous la lune, et presque plus à 250 points de côté', () => {
    const scene = bedSceneOf({
      kind: 'bare',
      sky: NIGHT,
      frame: frameOf(),
      view: VIEW,
      bodyX: 331,
    });
    const { glow } = scene;
    expect(glow.x).toBe(331);
    expect(glow.y).toBeCloseTo(scene.horizonY + GARDEN_3D.lake.bed.glow.below, 6);
    expect(bedGlowAt(glow, glow.x, glow.y)).toBe(1);
    expect(bedGlowAt(glow, glow.x - 250, glow.y)).toBeLessThan(0.02);
  });

  it('pose une ombre serrée au pied de l’île, décalée à l’opposé de la lune', () => {
    const scene = bedSceneOf({
      kind: 'bare',
      sky: NIGHT,
      frame: frameOf(),
      view: VIEW,
      bodyX: 331,
    });
    const half = GARDEN_3D.island.half;
    // Au pied de l'île (ses côtés suivent x et z), du côté de la lune et du côté opposé.
    const { right, away } = tileAxes();
    const moonX = right[0] + GARDEN_3D.lake.bed.lean * away[0];
    const towards = contactAt(scene, Math.sign(moonX) * (half + 0.2), 0);
    const opposite = contactAt(scene, -Math.sign(moonX) * (half + 0.2), 0);
    expect(opposite).toBeGreaterThan(towards);
    expect(towards).toBeGreaterThan(0.2);
    expect(contactAt(scene, half + 15, 0)).toBeLessThan(0.02);
    expect(contactAt(scene, 0, 0)).toBeLessThanOrEqual(GARDEN_3D.lake.bed.contact.most);
  });

  it('a pour horizon celui du lac (`landingPoints`) : le sol 2D et le 3D se rejoignent au même endroit', () => {
    const frame = frameOf();
    const scene = bedSceneOf({ kind: 'dry', sky: NIGHT, frame, view: VIEW, bodyX: 59 });
    expect(scene.horizonY).toBe(landingPoints(frame, VIEW, { x: 0, y: 0 }).horizonY);
    expect(scene.side).toBe(-1);
    expect(scene.look.haze).toBe(skyColorAt(NIGHT, scene.horizonY, VIEW.height));
  });
});

describe('bedColorAt', () => {
  it('compose le lit comme les deux dessins le font : base, lueur, lumière, ombre, contact, brume', () => {
    const scene = bedSceneOf({
      kind: 'bare',
      sky: NIGHT,
      frame: frameOf(),
      view: VIEW,
      bodyX: 331,
    });
    const y = VIEW.height - 10;
    const plain = bedColorAt(scene, 20, y, { lit: 0, shade: 0, contact: 0 });
    const profile = bedProfileAt(scene.look, VIEW.height - scene.horizonY, y - scene.horizonY);
    expect(plain.alpha).toBe(1);
    // Loin de la lune, sans relief : la base, à un rien de lueur près.
    expect(Math.abs(relativeLuminance(plain.color) - relativeLuminance(profile.base))).toBeLessThan(
      0.002,
    );
    const lit = bedColorAt(scene, 20, y, { lit: 1, shade: 0, contact: 0 });
    const shaded = bedColorAt(scene, 20, y, { lit: 0, shade: 1, contact: 0 });
    expect(relativeLuminance(lit.color)).toBeGreaterThan(relativeLuminance(plain.color));
    expect(relativeLuminance(shaded.color)).toBeLessThan(relativeLuminance(plain.color));
  });
});
