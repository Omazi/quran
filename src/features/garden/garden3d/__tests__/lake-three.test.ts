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

/**
 * D157 : le reflet, ouvert au contrôle. Sur le simulateur, le lac 3D manque des minutes durant
 * alors que la scène le tient ; l'eau est un miroir dont le reflet est dessiné EN PLEIN MILIEU du
 * rendu du jardin (rendu imbriqué). L'essai de D157 doit pouvoir le dessiner à part, ou jamais ;
 * sans qu'on le demande, rien ne change.
 */
describe('LakeView.reflection (D157, pour le contrôle)', () => {
  /** Un renderer qui note ce que le miroir lui demande. */
  function noting() {
    const seen: { target: unknown; waterVisible: boolean; mirror: THREE.Vector3 }[] = [];
    let target: unknown = null;
    const state = { lake: null as ReturnType<typeof buildLakeView> | null };
    const renderer = {
      autoClear: true,
      getRenderTarget: () => target,
      setRenderTarget: (next: unknown) => {
        target = next;
      },
      render: (_scene: THREE.Scene, camera: THREE.Camera) => {
        const water = state.lake === null ? null : waterOf(state.lake);
        seen.push({
          target,
          waterVisible: water?.visible ?? false,
          mirror: new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld),
        });
      },
      clear: () => undefined,
      xr: { enabled: false },
      shadowMap: { autoUpdate: true },
      state: { buffers: { depth: { setMask: () => undefined } }, viewport: () => undefined },
      getActiveCubeFace: () => 0,
      getActiveMipmapLevel: () => 0,
    };
    return { renderer, seen, state, target: () => target };
  }

  function lakeInAScene() {
    const lake = buildLakeView();
    lake.setKind('lake');
    const scene = new THREE.Scene();
    scene.add(lake.group);
    const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 400);
    camera.position.set(0, 60, 60);
    camera.lookAt(0, 0, 0);
    return { lake, scene, camera };
  }

  /** Ce que fait three.js pour l'eau, au milieu du rendu du jardin. */
  function nested(
    lake: ReturnType<typeof buildLakeView>,
    renderer: unknown,
    scene: THREE.Scene,
    camera: THREE.Camera,
  ) {
    const water = waterOf(lake);
    water.onBeforeRender(
      renderer as THREE.WebGLRenderer,
      scene,
      camera,
      water.geometry,
      water.material as THREE.Material,
      null as never,
    );
  }

  it('compte les reflets que l’eau dessine elle-même, au milieu du rendu (le chemin de l’appli)', () => {
    const { lake, scene, camera } = lakeInAScene();
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    const { renderer, seen } = noting();
    expect(lake.reflection.redrawn()).toBe(0);
    nested(lake, renderer, scene, camera);
    nested(lake, renderer, scene, camera);
    expect(lake.reflection.redrawn()).toBe(1);
    lake.invalidate();
    nested(lake, renderer, scene, camera);
    expect(lake.reflection.redrawn()).toBe(2);
    expect(seen).toHaveLength(2);
    lake.dispose();
  });

  it('sans rendu imbriqué, l’eau ne dessine plus son reflet ; drawNow le dessine à part, une fois tant que rien ne bouge', () => {
    const { lake, scene, camera } = lakeInAScene();
    const { renderer, seen } = noting();
    lake.reflection.setNested(false);
    nested(lake, renderer, scene, camera);
    expect(seen).toHaveLength(0);
    expect(lake.reflection.drawNow(renderer as never, scene, camera)).toBe(true);
    expect(lake.reflection.drawNow(renderer as never, scene, camera)).toBe(false);
    nested(lake, renderer, scene, camera);
    expect(seen).toHaveLength(1);
    expect(lake.reflection.redrawn()).toBe(1);
    lake.invalidate();
    expect(lake.reflection.drawNow(renderer as never, scene, camera)).toBe(true);
    expect(lake.reflection.redrawn()).toBe(2);
    lake.dispose();
  });

  it('drawNow, hors du rendu : matrices mises à jour comme le ferait le rendu, l’eau cachée dans son propre reflet, la cible et le réglage des ombres rendus', () => {
    const { lake, scene, camera } = lakeInAScene();
    // Ni la scène ni la caméra n'ont encore leurs matrices du monde : c'est le rendu qui les fait.
    const { renderer, seen, state, target } = noting();
    state.lake = lake;
    expect(lake.reflection.drawNow(renderer as never, scene, camera)).toBe(true);
    const [drawn] = seen;
    // La caméra du reflet est le miroir de la caméra sous le plan de l'eau.
    const waterY = GARDEN_3D.lake.waterY;
    expect(drawn?.mirror.x).toBeCloseTo(0, 6);
    expect(drawn?.mirror.y).toBeCloseTo(2 * waterY - 60, 6);
    expect(drawn?.mirror.z).toBeCloseTo(60, 6);
    expect(drawn?.target).not.toBeNull();
    expect(drawn?.waterVisible).toBe(false);
    expect(waterOf(lake).visible).toBe(true);
    expect(target()).toBeNull();
    expect(renderer.shadowMap.autoUpdate).toBe(true);
    lake.dispose();
  });

  it('donne la cible de rendu du miroir, en demi-flottants comme three.js la fait', () => {
    const lake = buildLakeView();
    const water = waterOf(lake) as THREE.Mesh & { getRenderTarget(): THREE.WebGLRenderTarget };
    expect(lake.reflection.target()).toBe(water.getRenderTarget());
    expect(lake.reflection.target().texture.type).toBe(THREE.HalfFloatType);
    lake.dispose();
  });

  it('drawNow ne dessine rien pour une eau qui n’est pas montrée, et ne la montre jamais', () => {
    const { lake, scene, camera } = lakeInAScene();
    const { renderer, seen } = noting();
    lake.setKind('dry');
    expect(lake.reflection.drawNow(renderer as never, scene, camera)).toBe(false);
    expect(waterOf(lake).visible).toBe(false);
    lake.setKind('lake');
    scene.remove(lake.group);
    expect(lake.reflection.drawNow(renderer as never, scene, camera)).toBe(false);
    scene.add(lake.group);
    lake.group.visible = false;
    expect(lake.reflection.drawNow(renderer as never, scene, camera)).toBe(false);
    expect(seen).toHaveLength(0);
    expect(lake.reflection.redrawn()).toBe(0);
    lake.dispose();
  });
});
