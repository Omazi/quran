/**
 * Le lieu où le jardin est posé (D142) : un lac quand l'eau est là, une terre quand elle n'y est
 * pas, rien du tout pour les jardins qui n'en demandent pas. Le reflet du jardin dans l'eau est un
 * second dessin : il ne doit être refait que lorsque quelque chose qu'il montre a bougé.
 */
import * as THREE from 'three';

import { skyStateAt } from '../../sky/sky-state';
import { BED_LIGHT, BED_RELIEF } from '../bed-relief.generated';
import { cameraDirection, DEFAULT_ORBIT, frustumOf, type Orbit } from '../camera-rig';
import { GARDEN_3D } from '../config';
import { bedSceneOf } from '../ground-bed';
import { buildLakeView } from '../lake-three';
import { stageFrameFor } from '../stage-frame';

/** Le miroir de l'eau : le seul objet du groupe qui redessine la scène. */
function waterOf(view: { group: THREE.Group }): THREE.Mesh {
  const found = view.group.children.find(
    (child): child is THREE.Mesh => (child as { isReflector?: boolean }).isReflector === true,
  );
  if (found === undefined) throw new Error('le lac n’a pas de miroir');
  return found;
}

function earthOf(view: { group: THREE.Group }): THREE.Mesh {
  const found = view.group.children.find(
    (child): child is THREE.Mesh =>
      child instanceof THREE.Mesh && (child as { isReflector?: boolean }).isReflector !== true,
  );
  if (found === undefined) throw new Error('le lac n’a pas de terre');
  return found;
}

describe('buildLakeView', () => {
  it('ne montre rien tant qu’on ne lui demande pas de lieu', () => {
    const lake = buildLakeView();
    expect(lake.group.visible).toBe(false);
    lake.dispose();
  });

  it('montre le lac, la terre sèche ou la terre nue, jamais deux à la fois', () => {
    const lake = buildLakeView();
    lake.setKind('lake');
    expect(lake.group.visible).toBe(true);
    expect(waterOf(lake).visible).toBe(true);
    expect(earthOf(lake).visible).toBe(false);
    lake.setKind('dry');
    expect(waterOf(lake).visible).toBe(false);
    expect(earthOf(lake).visible).toBe(true);
    lake.setKind('none');
    expect(lake.group.visible).toBe(false);
    lake.dispose();
  });

  it('pose l’eau sous la bordure de l’île et le lit du lac 0,30 m sous elle, juste au-dessus de l’eau (D165)', () => {
    const lake = buildLakeView();
    // L'île descend à -0.71 : l'eau est au-dessus de son pied, le lit aussi, un peu plus haut.
    expect(waterOf(lake).position.y).toBeLessThan(earthOf(lake).position.y);
    expect(waterOf(lake).position.y).toBeGreaterThan(GARDEN_3D.island.bottom);
    expect(earthOf(lake).position.y).toBe(-0.3);
    lake.dispose();
  });

  it('prend les couleurs du ciel de l’heure', () => {
    const lake = buildLakeView();
    const uniforms = (waterOf(lake).material as THREE.ShaderMaterial).uniforms;
    lake.setSky(skyStateAt(10));
    const day = (uniforms.uNear?.value as THREE.Color).clone();
    lake.setSky(skyStateAt(21.5));
    const night = (uniforms.uNear?.value as THREE.Color).clone();
    expect(night.getHex()).not.toBe(day.getHex());
    // La nuit, l'eau est sombre.
    expect(night.r + night.g + night.b).toBeLessThan(day.r + day.g + day.b);
    lake.dispose();
  });

  it('tourne son horizon avec le jardin', () => {
    const lake = buildLakeView();
    const uniforms = (waterOf(lake).material as THREE.ShaderMaterial).uniforms;
    lake.setAzimuth(0);
    const first = (uniforms.uDir?.value as THREE.Vector2).clone();
    lake.setAzimuth(Math.PI / 2);
    expect((uniforms.uDir?.value as THREE.Vector2).distanceTo(first)).toBeGreaterThan(0.5);
    lake.dispose();
  });

  it('ne redessine le reflet qu’une fois quand rien ne bouge', () => {
    const lake = buildLakeView();
    lake.setKind('lake');
    const water = waterOf(lake);
    let drawn = 0;
    // Le dessin du reflet de three.js est remplacé : on compte seulement les appels qui passent.
    const renderer = {
      getRenderTarget: () => null,
      setRenderTarget: () => undefined,
      render: () => {
        drawn += 1;
      },
      clear: () => undefined,
      xr: { enabled: false },
      shadowMap: { autoUpdate: false },
      state: { buffers: { depth: { setMask: () => undefined } } },
      getActiveCubeFace: () => 0,
      getActiveMipmapLevel: () => 0,
    } as unknown as THREE.WebGLRenderer;
    const scene = new THREE.Scene();
    scene.add(lake.group);
    const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 400);
    camera.position.set(0, 60, 60);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    lake.group.updateMatrixWorld(true);
    const frame = () => {
      water.visible = true;
      water.onBeforeRender(
        renderer,
        scene,
        camera,
        water.geometry,
        water.material as THREE.Material,
        null as never,
      );
    };
    frame();
    frame();
    frame();
    expect(drawn).toBe(1);
    lake.invalidate();
    frame();
    expect(drawn).toBe(2);
    lake.dispose();
  });
});

describe('LakeView.inspect (D153, pour le contrôle)', () => {
  it('dit le sol tenu par la scène, ce qui en est visible et combien il se voit', () => {
    const lake = buildLakeView();
    expect(lake.inspect()).toEqual({
      kind: 'none',
      isInScene: false,
      isGroupVisible: false,
      isWaterVisible: false,
      isEarthVisible: false,
      waterShown: 1,
      earthOpacity: 1,
    });
    const scene = new THREE.Scene();
    scene.add(lake.group);
    lake.setKind('lake');
    lake.setSpread({ reach: 12, shown: 0.4 });
    expect(lake.inspect()).toEqual({
      kind: 'lake',
      isInScene: true,
      isGroupVisible: true,
      isWaterVisible: true,
      isEarthVisible: true,
      waterShown: 0.4,
      earthOpacity: 1,
    });
    lake.setKind('dry');
    expect(lake.inspect()).toMatchObject({
      kind: 'dry',
      isWaterVisible: false,
      isEarthVisible: true,
    });
    lake.dispose();
  });
});

/** Une empreinte d'un texte (FNV-1a, 32 bits), pour reconnaître un programme sans le recopier. */
function fingerprint(text: string): string {
  let hash = 0x811c9dc5;
  for (let k = 0; k < text.length; k += 1) {
    hash ^= text.charCodeAt(k);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

/**
 * Le programme de l'eau sur main (594db96c), avant D165 : son empreinte SHA-256 y était
 * 642ec351d17e70777ebef23c4922af60cb8a6214ad423c01ad54605d2701312d, et celle-ci en FNV-1a.
 */
const WATER_PROGRAM = '52df8684';

/** La caméra du jardin, posée comme `garden-three.ts` `setOrbit` la pose. */
function cameraOf(orbit: Orbit, view: { width: number; height: number }, anchor: never) {
  const frame = frustumOf(orbit, view.width / view.height, anchor);
  const { near, far, distance } = GARDEN_3D.camera;
  const camera = new THREE.OrthographicCamera(
    frame.left,
    frame.right,
    frame.top,
    frame.bottom,
    near,
    far,
  );
  const target = new THREE.Vector3(...GARDEN_3D.picture.target);
  const [x, y, z] = cameraDirection(orbit);
  camera.position.set(target.x + x * distance, target.y + y * distance, target.z + z * distance);
  camera.up.set(0, 1, 0);
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return camera;
}

/** Une couleur `#rrggbb` en sRGB de 0 à 1, comme le programme du lit la reçoit. */
function srgb(hex: string): number[] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
}

function bedUniforms(lake: ReturnType<typeof buildLakeView>): Record<string, { value: unknown }> {
  const material = earthOf(lake).material as THREE.MeshLambertMaterial;
  const compiled = {
    uniforms: {} as Record<string, { value: unknown }>,
    vertexShader: '#include <common>\n#include <worldpos_vertex>',
    fragmentShader:
      '#include <common>\n#include <shadowmap_pars_fragment>\n#include <opaque_fragment>',
  };
  material.onBeforeCompile(compiled as never, undefined as never);
  return compiled.uniforms;
}

describe('le lit du lac en 3D (D165)', () => {
  const VIEW = { width: 390, height: 844 };
  const ROOM = { top: 150, bottom: 684 };

  function restingBed(kind: 'bare' | 'dry', hour: number, bodyX: number) {
    const frame = stageFrameFor(VIEW, ROOM, { framing: 'island' });
    const lake = buildLakeView();
    lake.setKind(kind);
    lake.setSky(skyStateAt(hour));
    lake.setView(VIEW.width, VIEW.height);
    lake.setSunPlace(bodyX / VIEW.width);
    lake.setCamera(cameraOf(DEFAULT_ORBIT, VIEW, frame as never));
    const scene = bedSceneOf({ kind, sky: skyStateAt(hour), frame, view: VIEW, bodyX });
    return { lake, scene, uniforms: bedUniforms(lake) };
  }

  it('reçoit exactement ce que le sol à plat dessine : couleurs, horizon, lueur, côté, ombre', () => {
    for (const [kind, hour, bodyX] of [
      ['bare', 21.5, 331],
      ['dry', 21.5, 59],
      ['bare', 10, 331],
      ['dry', 18.2, 331],
    ] as const) {
      const { lake, scene, uniforms } = restingBed(kind, hour, bodyX);
      const { look } = scene;
      const vec = (name: string) => (uniforms[name]?.value as THREE.Vector3).toArray();
      for (const [name, colour] of [
        ['uNear', look.near],
        ['uFar', look.far],
        ['uHaze', look.haze],
        ['uLight', look.light],
        ['uShade', look.shade],
        ['uGlowColor', look.glow],
      ] as const) {
        expect(vec(name)).toEqual(srgb(colour).map((v) => expect.closeTo(v, 6)));
      }
      expect(uniforms.uHorizonY?.value).toBeCloseTo(scene.horizonY, 3);
      const glow = (uniforms.uGlow?.value as THREE.Vector4).toArray();
      expect(glow[0]).toBeCloseTo(scene.glow.x, 3);
      expect(glow[1]).toBeCloseTo(scene.glow.y, 3);
      expect(uniforms.uSide?.value).toBe(scene.side);
      const light = (uniforms.uLightDir?.value as THREE.Vector2).toArray();
      expect(light[0]).toBeCloseTo(BED_LIGHT[0], 6);
      expect(light[1]).toBeCloseTo(BED_LIGHT[1], 6);
      const contact = (uniforms.uContact?.value as THREE.Vector4).toArray();
      expect(contact[0]).toBeCloseTo(scene.contact.centre[0], 6);
      expect(contact[1]).toBeCloseTo(scene.contact.centre[1], 6);
      expect(contact[2]).toBe(scene.contact.half);
      lake.dispose();
    }
  });

  it('lit la petite texture de sa terre, qui se répète et a ses mipmaps (pas de moiré)', () => {
    const { lake, uniforms } = restingBed('dry', 21.5, 331);
    const map = uniforms.uRelief?.value as THREE.DataTexture;
    expect(map.image.width).toBe(BED_RELIEF.dry.size);
    expect(map.wrapS).toBe(THREE.RepeatWrapping);
    expect(map.wrapT).toBe(THREE.RepeatWrapping);
    expect(map.generateMipmaps).toBe(true);
    expect(uniforms.uTile?.value).toBeCloseTo(BED_RELIEF.dry.tile, 6);
    lake.setKind('bare');
    expect((uniforms.uRelief?.value as THREE.DataTexture).image.width).toBe(BED_RELIEF.bare.size);
    lake.dispose();
  });

  it('prend la lumière du côté de la lune même quand on tourne le jardin', () => {
    const { lake, uniforms } = restingBed('bare', 21.5, 331);
    const frame = stageFrameFor(VIEW, ROOM, { framing: 'island' });
    lake.setCamera(cameraOf({ ...DEFAULT_ORBIT, azimuth: Math.PI / 2 }, VIEW, frame as never));
    const light = (uniforms.uLightDir?.value as THREE.Vector2).toArray();
    expect(Math.hypot(light[0] - BED_LIGHT[0], light[1] - BED_LIGHT[1])).toBeGreaterThan(0.5);
    lake.dispose();
  });

  it('ne lit sa texture que trois fois par pixel', () => {
    const material = earthOf(restingBed('bare', 21.5, 331).lake).material as THREE.Material;
    const compiled = {
      uniforms: {} as Record<string, { value: unknown }>,
      vertexShader: '#include <common>\n#include <worldpos_vertex>',
      fragmentShader:
        '#include <common>\n#include <shadowmap_pars_fragment>\n#include <opaque_fragment>',
    };
    material.onBeforeCompile(compiled as never, undefined as never);
    expect(compiled.fragmentShader.match(/texture2D\(uRelief/g)).toHaveLength(3);
  });

  it('ne reçoit plus les ombres portées du jardin, qui s’étiraient jusqu’à l’horizon (D166)', () => {
    // Au coucher (capture du contrôle de ccb6f3b8), la lumière du jardin rase le sol à 18° et
    // vient de l'avant gauche : les palmiers jetaient sur le lit des ombres trois fois plus longues
    // qu'eux, vers le soleil dessiné en haut à droite. Le lit garde son ombre de contact (D165).
    const { lake } = restingBed('dry', 18.2, 331);
    const earth = earthOf(lake);
    expect(earth.receiveShadow).toBe(false);
    const compiled = {
      uniforms: {} as Record<string, { value: unknown }>,
      vertexShader: '#include <common>\n#include <worldpos_vertex>',
      fragmentShader:
        '#include <common>\n#include <shadowmap_pars_fragment>\n#include <opaque_fragment>',
    };
    (earth.material as THREE.Material).onBeforeCompile(compiled as never, undefined as never);
    expect(compiled.fragmentShader).not.toContain('getShadowMask');
    expect(compiled.fragmentShader).toContain('uContactAmount');
    lake.dispose();
  });
});

describe('le lac, quand il y a de l’eau, ne change pas d’un pixel (D165)', () => {
  it('garde son programme et ses valeurs', () => {
    const lake = buildLakeView();
    const water = waterOf(lake);
    const material = water.material as THREE.ShaderMaterial;
    lake.setKind('lake');
    lake.setSky(skyStateAt(21.5));
    lake.setAzimuth(0.3);
    lake.setSunPlace(0.8);
    // L'empreinte du programme de l'eau et ses valeurs, relevées sur main (594db96c) avant D165.
    expect(fingerprint(material.fragmentShader + material.vertexShader)).toBe(WATER_PROGRAM);
    const values = Object.fromEntries(
      Object.entries(material.uniforms)
        .filter(([key]) => key !== 'tDiffuse' && key !== 'textureMatrix')
        .map(([key, item]) => [
          key,
          (item.value as { toArray?: () => number[] })?.toArray?.() ?? item.value,
        ]),
    );
    expect(JSON.stringify(values)).toBe(
      '{"color":[0.21223075740342195,0.21223075740342195,0.21223075740342195],"uNear":[0.004391442035325718,0.008023192982520563,0.02955683443236377],"uFar":[0.01680737574872402,0.018500220124016656,0.06480326668529614],"uDir":[0.8844892518835475,0.46656056766778126],"uFade":[16.6,18.4],"uSpan":[-18,15],"uMix":0.85,"uTint":[0.5711248294565854,0.6444796819634361,0.8879231178794775],"uTime":0,"uGlint":[0.007499032040460618,0.00972121731707524,0.023153366173251366],"uHorizonGlow":[0.010329823026364548,0.010960094003125918,0.025186859622305935],"uSunPath":[0.6000000000000001,1,0],"uGlitter":[1,0.085,2.6],"uGlitterColor":[0,0,0],"uSpread":[1000000,2.5,1]}',
    );
    expect(water.position.y).toBe(-0.35);
    expect(water.renderOrder).toBe(-1);
    lake.dispose();
  });
});
