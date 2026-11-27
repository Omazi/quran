import { DAYLIGHT_LOOK, lookOf, multipliedColor, shapedLight } from '../garden-look';
import { readGardenModel } from '../garden-model';
import { GardenModelError, type Glb } from '../glb';
import { parseGlb } from '../glb';
import { shippedGardenBytes } from '../test-support/shipped-model';

/** A baked garden with no mesh, only its settings. */
function gardenWith(garden: Record<string, unknown>): Glb {
  return {
    json: { asset: { version: '2.0' }, extras: { garden: { textures: [], ...garden } }, nodes: [] },
    bin: new Uint8Array(0),
  } as unknown as Glb;
}

const DUSK = {
  ...DAYLIGHT_LOOK,
  key: 1.2,
  haze: { color: 0xf2c9a8, amount: 0.3 },
};

describe('the look of a garden', () => {
  it('is null for a garden that names none: the scene takes the daylight look', () => {
    expect(lookOf(undefined)).toBeNull();
    expect(readGardenModel(gardenWith({})).look).toBeNull();
  });

  it('is read from the file for a garden that has its own', () => {
    expect(readGardenModel(gardenWith({ look: DUSK })).look).toEqual(DUSK);
  });

  it('refuses a look that is not fully described, or whose colours are not colours', () => {
    const { haze: _haze, ...withoutHaze } = DUSK;
    expect(() => lookOf(withoutHaze)).toThrow(GardenModelError);
    expect(() => lookOf({ ...DUSK, rim: { color: -4, strength: 1 } })).toThrow(GardenModelError);
    expect(() => lookOf({ ...DUSK, key: Number.NaN })).toThrow(GardenModelError);
    expect(() => lookOf('dusk')).toThrow(GardenModelError);
  });

  it('keeps its amounts within what the shader expects', () => {
    expect(() => lookOf({ ...DUSK, shadow: 1.4 })).toThrow(GardenModelError);
    expect(() => lookOf({ ...DUSK, haze: { color: 0xffffff, amount: -0.1 } })).toThrow(
      GardenModelError,
    );
  });

  it('reads the level-1 garden that ships with the app', () => {
    const look = readGardenModel(parseGlb(shippedGardenBytes())).look;
    expect(look === null || lookOf(look) !== null).toBe(true);
  });
});

describe('multipliedColor', () => {
  it('multiplies two colours channel by channel', () => {
    expect(multipliedColor(0xffffff, 0x336699)).toBe(0x336699);
    expect(multipliedColor(0x808080, 0xff8000)).toBe(0x804000);
    expect(multipliedColor(0x000000, 0xffffff)).toBe(0x000000);
  });
});

describe('shapedLight: the light a look makes of the light of the hour', () => {
  const noon = {
    sky: { color: 0xffffff, ground: 0xcfc3b0, intensity: 1.9 },
    sun: { color: 0xfff3df, intensity: 1.75 },
    shadow: 0.55,
  };

  it('makes the sun stronger and the fill of the sky weaker, so that shadows read', () => {
    const shaped = shapedLight(noon, DAYLIGHT_LOOK);
    expect(shaped.sun.intensity).toBeCloseTo(noon.sun.intensity * DAYLIGHT_LOOK.key, 6);
    expect(shaped.sky.intensity).toBeCloseTo(noon.sky.intensity * DAYLIGHT_LOOK.fill, 6);
    expect(shaped.sun.intensity / shaped.sky.intensity).toBeGreaterThan(
      noon.sun.intensity / noon.sky.intensity,
    );
  });

  it('tints the sky cool and the ground warm, and leaves the colour of the sun', () => {
    const shaped = shapedLight(noon, DAYLIGHT_LOOK);
    expect(shaped.sky.color).toBe(multipliedColor(noon.sky.color, DAYLIGHT_LOOK.fillTint));
    expect(shaped.sky.ground).toBe(multipliedColor(noon.sky.ground, DAYLIGHT_LOOK.bounceTint));
    expect(shaped.sun.color).toBe(noon.sun.color);
  });

  it('never makes the shadows of an hour lighter', () => {
    expect(shapedLight(noon, DAYLIGHT_LOOK).shadow).toBe(Math.max(0.55, DAYLIGHT_LOOK.shadow));
    expect(shapedLight({ ...noon, shadow: 0.95 }, DAYLIGHT_LOOK).shadow).toBe(0.95);
  });

  it('shapes the light by the share asked: none of it leaves the light of the hour as it is', () => {
    expect(shapedLight(noon, DAYLIGHT_LOOK, 0)).toEqual(noon);
    const half = shapedLight(noon, DAYLIGHT_LOOK, 0.5);
    const whole = shapedLight(noon, DAYLIGHT_LOOK, 1);
    expect(half.sun.intensity).toBeCloseTo((noon.sun.intensity + whole.sun.intensity) / 2, 6);
    expect(half.sky.intensity).toBeCloseTo((noon.sky.intensity + whole.sky.intensity) / 2, 6);
    expect(half.shadow).toBeGreaterThanOrEqual(noon.shadow);
    expect(half.shadow).toBeLessThanOrEqual(whole.shadow);
    expect(whole).toEqual(shapedLight(noon, DAYLIGHT_LOOK));
  });

  it('changes nothing with a neutral look', () => {
    const neutral = {
      ...DAYLIGHT_LOOK,
      key: 1,
      fill: 1,
      fillTint: 0xffffff,
      bounceTint: 0xffffff,
      shadow: 0,
    };
    expect(shapedLight(noon, neutral)).toEqual(noon);
  });
});
