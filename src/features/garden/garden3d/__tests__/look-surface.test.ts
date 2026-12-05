import * as THREE from 'three';

import { GARDEN_3D } from '../config';
import { readGardenModel } from '../garden-model';
import { parseGlb } from '../glb';
import { furrowsRunAlongX, injectLook, newLookUniforms, surfaceOf } from '../look-three';
import { positionsOf } from '../plant-parts';
import { shippedGardenBytes } from '../test-support/shipped-model';

describe('surfaceOf: what a material of the garden is made of, by its name', () => {
  it('knows the ground: lawns, earth, sand, and what the tool lays on them', () => {
    for (const name of ['lawn', 'earth', 'sand', 'ground-e9e0d0', 'paving', 'masonry']) {
      expect({ name, ground: surfaceOf(name, null).isGround }).toEqual({ name, ground: true });
    }
    expect(surfaceOf('anything', 'wilt').isGround).toBe(true);
    expect(surfaceOf('NormalTree_Leaves', null).isGround).toBe(false);
  });

  it('gives paving its joints, masonry its courses and sand its ripples, and nothing else', () => {
    expect(surfaceOf('paving', null).pattern).toBe('paving');
    expect(surfaceOf('masonry', null).pattern).toBe('masonry');
    expect(surfaceOf('sand', 'dead').pattern).toBe('sand');
    expect(surfaceOf('ground-e9e0d0', null).pattern).toBeNull();
    expect(surfaceOf('lawn', 'wilt').pattern).toBeNull();
    expect(surfaceOf('colormap', null).pattern).toBeNull();
  });

  it('shades the foot of what stands on the ground: plants more and higher than what is built', () => {
    const tree = surfaceOf('NormalTree_Bark', null, true);
    const wall = surfaceOf('colormap', null, false);
    expect(tree.foot).not.toBeNull();
    expect(wall.foot).not.toBeNull();
    expect(tree.foot?.height).toBeGreaterThan(wall.foot?.height ?? 0);
    expect(tree.foot?.shade).toBeLessThan(wall.foot?.shade ?? 0);
  });

  it('shades no foot of the ground itself, of water, of light, of shade or of the cover', () => {
    for (const name of [
      'lawn',
      'earth',
      'sand',
      'ground-d3c8b5',
      'paving',
      'masonry',
      'slab',
      'glow',
      'shade',
      'pond',
      'pond-shore',
      'water',
      'water-deep',
      'cover-grass',
      'cover-stone',
    ]) {
      expect({ name, foot: surfaceOf(name, null, true).foot }).toEqual({ name, foot: null });
    }
  });
});

describe('the earth in the shader: its real soil, or a grain worked out for it (D111, D116)', () => {
  /** The fragment shader of a lambert material once the look of `surface` is added. */
  function fragmentOf(surface: ReturnType<typeof surfaceOf>): string {
    const shader = {
      uniforms: {},
      vertexShader: THREE.ShaderLib.lambert.vertexShader,
      fragmentShader: THREE.ShaderLib.lambert.fragmentShader,
    };
    injectLook(shader as never, newLookUniforms(), { ...surface, isWater: false });
    return shader.fragmentShader;
  }
  const plain = surfaceOf('earth', 'dead');
  const SOIL = { furrows: 0.4, even: [1.2, 0.96, 0.75] } as const;
  const real = surfaceOf('earth', 'dead', false, SOIL);

  it('knows a real soil from the model, never from a name', () => {
    expect(plain.isEarth).toBe(true);
    expect(plain.soil).toBeNull();
    expect(real.isEarth).toBe(true);
    expect(real.soil).toEqual(SOIL);
    // Only the earth has a soil: a lawn that claimed one would be drawn as a lawn.
    expect(surfaceOf('lawn', 'wilt', false, SOIL).soil).toBeNull();
  });

  it('works out a grain for an earth that has no real soil yet, as before', () => {
    const fragment = fragmentOf(plain);
    expect(fragment).toContain('lookGrain');
    expect(fragment).not.toContain('lookFurrow');
  });

  it('never lays a second grain on a real soil: its texture is its grain', () => {
    const fragment = fragmentOf(real);
    expect(fragment).not.toContain('lookGrain');
    expect(fragment).not.toContain('lookHash');
  });

  it('softens the furrows of a real soil where they are thinner than a few pixels', () => {
    const fragment = fragmentOf(real);
    const { softFrom, flatAt } = GARDEN_3D.earth.furrows;
    // How many pixels a furrow spans, from the place of each pixel in the garden: what counts is
    // how far apart the furrows are across, each bed by the way its own furrows run.
    expect(fragment).toContain('vec2( dFdx( lookEarth.x ), dFdy( lookEarth.x ) )');
    expect(fragment).toContain('vec2( dFdx( lookEarth.y ), dFdy( lookEarth.y ) )');
    expect(fragment).toContain('lookEarth.x * lookEarth.y > 0.0 ? lookAcrossZ : lookAcrossX');
    expect(fragment).toContain(`float lookFurrowPixels = ${(0.4).toFixed(3)} / lookPixel;`);
    expect(fragment).toContain(
      `lookFurrow = clamp( ( lookFurrowPixels - ${flatAt.toFixed(2)} ) / ${(softFrom - flatAt).toFixed(2)}, 0.0, 1.0 );`,
    );
    // The tone goes to the even tone of the place: as light as the model names in each vertex's
    // fourth value, in the hue the model names for the soil; only where a vertex names one (the
    // ground around the beds names none). No division: at the edge of a furrow seen from low,
    // where a screen works a colour out a little past its triangle, nothing can blow up.
    expect(fragment).toContain('if ( vColor.a > 0.002 )');
    expect(fragment).toContain('vec3( 1.2000, 0.9600, 0.7500 ) * clamp( vColor.a, 0.0, 1.0 )');
    expect(fragment).toContain(
      'diffuseColor.rgb = lookBase * mix( lookEven, clamp( vColor.rgb, 0.0, 1.0 ), lookFurrow );',
    );
    expect(fragment).not.toMatch(/vColor\.a \//);
    // The earth's own colour and grain are taken before the vertices' tone is laid on them.
    expect(fragment.indexOf('vec3 lookBase = diffuseColor.rgb;')).toBeGreaterThan(
      fragment.indexOf('#include <map_fragment>'),
    );
    expect(fragment.indexOf('vec3 lookBase = diffuseColor.rgb;')).toBeLessThan(
      fragment.indexOf('#include <color_fragment>'),
    );
    // The fourth value is not an opacity: the earth stays as opaque as its material.
    expect(fragment).toContain('diffuseColor.a = opacity;');
    // The light too: the furrow's slope fades to the flat of the plot.
    const afterNormal = fragment.slice(fragment.indexOf('#include <normal_fragment_begin>'));
    expect(afterNormal).toContain('normal = normalize( mix( lookUp, normal, lookFurrow ) );');
  });

  it('shows furrows whole at rest on a phone, and flat before they could shimmer', () => {
    const { softFrom, flatAt } = GARDEN_3D.earth.furrows;
    // Two pixels a furrow is the least a screen can draw: flat well before.
    expect(flatAt).toBeGreaterThanOrEqual(2.4);
    expect(softFrom).toBeGreaterThan(flatAt + 1.5);
    // The whole island on the narrowest phone (320 points, two pixels a point) shows a furrow
    // over about six pixels: whole.
    expect(softFrom).toBeLessThanOrEqual(5.5);
  });

  it('keeps the earth the water wets on both', () => {
    for (const fragment of [fragmentOf(plain), fragmentOf(real)]) {
      expect(fragment).toContain('uLookWetTone');
      expect(fragment).toContain('waterDistance( lookEarth )');
    }
  });

  it('gives no furrow to anything that is not the earth', () => {
    const lawn = fragmentOf(surfaceOf('lawn', 'wilt'));
    expect(lawn).not.toContain('lookFurrow');
    expect(lawn).not.toContain('lookGrain');
  });
});

describe('which way the furrows of a bed run (D116)', () => {
  it('runs them along x where x and z have the same sign, along z in the two other quarters', () => {
    expect(furrowsRunAlongX(3, 3)).toBe(true);
    expect(furrowsRunAlongX(-3, -3)).toBe(true);
    expect(furrowsRunAlongX(3, -3)).toBe(false);
    expect(furrowsRunAlongX(-3, 3)).toBe(false);
  });

  it('is how the shipped garden is raked: in each quarter the earth rises and falls across them', () => {
    const model = readGardenModel(parseGlb(shippedGardenBytes()));
    const earth = model.meshes.find((mesh) => mesh.material.name === 'earth');
    if (earth === undefined) throw new Error('the garden has its earth');
    const positions = positionsOf(earth);
    const scale = earth.positionScale;
    // The vertices of the raked beds: the only earth that stands above the ground, and under the
    // 6 cm of a laid bed.
    const raked: [number, number, number][] = [];
    for (let v = 0; v < earth.vertexCount; v += 1) {
      const y = (positions[v * 3 + 1] ?? 0) * scale;
      if (y > 0.004 && y < 0.055) {
        raked.push([(positions[v * 3] ?? 0) * scale, y, (positions[v * 3 + 2] ?? 0) * scale]);
      }
    }
    expect(raked.length).toBeGreaterThan(3000);
    for (const [sx, sz] of [
      [1, 1],
      [1, -1],
      [-1, -1],
      [-1, 1],
    ] as const) {
      const bed = raked.filter(([x, , z]) => Math.sign(x) === sx && Math.sign(z) === sz);
      expect(bed.length).toBeGreaterThan(700);
      // How much the height changes between two neighbours along x, and along z: a furrow is
      // level along its run and goes from crest to hollow across it.
      const roughness = (along: 0 | 2) => {
        const other = along === 0 ? 2 : 0;
        const lines = new Map<number, [number, number][]>();
        for (const vertex of bed) {
          const key = Math.round(vertex[other] * 1000);
          lines.set(key, [...(lines.get(key) ?? []), [vertex[along], vertex[1]]]);
        }
        let sum = 0;
        let count = 0;
        for (const line of lines.values()) {
          line.sort((a, b) => a[0] - b[0]);
          for (let k = 1; k < line.length; k += 1) {
            sum += Math.abs((line[k]?.[1] ?? 0) - (line[k - 1]?.[1] ?? 0));
            count += 1;
          }
        }
        return sum / Math.max(1, count);
      };
      const alongX = furrowsRunAlongX(sx * 5, sz * 5);
      const [level, across] = alongX ? [roughness(0), roughness(2)] : [roughness(2), roughness(0)];
      expect(across).toBeGreaterThan(level * 3);
    }
  });
});
