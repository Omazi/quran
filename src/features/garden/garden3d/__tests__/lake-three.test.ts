/**
 * Le lieu où le jardin est posé (D142) : un lac quand l'eau est là, une terre quand elle n'y est
 * pas, rien du tout pour les jardins qui n'en demandent pas. Le reflet du jardin dans l'eau est un
 * second dessin : il ne doit être refait que lorsque quelque chose qu'il montre a bougé.
 */
import * as THREE from 'three';

import { skyStateAt } from '../../sky/sky-state';
import { GARDEN_3D } from '../config';
import { buildLakeView } from '../lake-three';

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

  it('donne à la terre une lueur de sa propre couleur, plus forte près de nous : éclairée, elle a la couleur dessinée sous l’image fixe (D150)', () => {
    const lake = buildLakeView();
    lake.setKind('bare');
    const material = earthOf(lake).material as THREE.MeshLambertMaterial;
    const compiled = {
      uniforms: {} as Record<string, { value: unknown }>,
      vertexShader: '#include <common>\n#include <worldpos_vertex>',
      fragmentShader:
        '#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>',
    };
    material.onBeforeCompile(compiled as never, undefined as never);
    const { far, near } = GARDEN_3D.lake.earthGlow;
    expect(near).toBeGreaterThan(far);
    expect(far).toBeGreaterThan(0);
    expect(compiled.uniforms.uGlow?.value).toEqual(new THREE.Vector2(far, near));
    expect(compiled.fragmentShader).toContain(
      'totalEmissiveRadiance += diffuseColor.rgb * mix(uGlow.x, uGlow.y, earthNear)',
    );
    lake.dispose();
  });

  it('pose l’eau sous la bordure de l’île et la terre juste dessous', () => {
    const lake = buildLakeView();
    // L'île descend à -0.71 : l'eau est au-dessus de son pied, la terre aussi, mais plus haut.
    expect(waterOf(lake).position.y).toBeLessThan(earthOf(lake).position.y);
    expect(waterOf(lake).position.y).toBeGreaterThan(GARDEN_3D.island.bottom);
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

  it('donne les matériaux de l’eau et de la terre, pour savoir si three.js leur a fait un programme', () => {
    const lake = buildLakeView();
    const { water, earth } = lake.materials();
    expect(water).toBe(waterOf(lake).material);
    expect(earth).toBe(earthOf(lake).material);
    lake.dispose();
  });
});
