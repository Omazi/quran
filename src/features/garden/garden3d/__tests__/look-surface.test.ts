import { surfaceOf } from '../look-three';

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
