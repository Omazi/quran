import { forgetGardenArtFiles, gardenArtEntry, loadGardenArtFiles } from '../index';
import { INDEX, text } from '../test-support/pack-fixture';

type Device = NonNullable<Parameters<typeof loadGardenArtFiles>[1]>;

/** A device where the pack of the manifest is already installed for `level`: nothing to download. */
function deviceWith(level: number, sha256: string): Device {
  const files = new Map<string, Uint8Array>([
    ['installed.json', text(JSON.stringify({ sha256 }))],
    ['index.json', text(JSON.stringify({ ...INDEX, level }))],
    ['garden.glb', text('glTF-model')],
  ]);
  return {
    download: async () => {
      throw new Error('nothing should be downloaded');
    },
    hasPack: () => false,
    packSize: () => 0,
    packDigest: async () => '',
    readPack: async () => new Uint8Array(),
    removePack: () => undefined,
    readInstalled: async (_level, path) => files.get(path) ?? null,
    writeInstalled: async () => undefined,
    clearInstalled: () => files.clear(),
    uri: (_level, path) => `file:///garden-art/level-${level}/${path}`,
  } as Device;
}

describe('loadGardenArtFiles', () => {
  beforeEach(() => forgetGardenArtFiles());

  it('names the pack a garden came from: the start of the SHA-256 of the manifest', async () => {
    const entry = gardenArtEntry(2);
    if (entry === null) throw new Error('the manifest has the pack of level 2');
    const files = await loadGardenArtFiles(2, deviceWith(2, entry.sha256));
    expect(files.level).toBe(2);
    // A pack built again (the gardens of the other levels, for the order of D116) has another
    // SHA-256: what the app keeps outside itself under the name of the old pack is not reused.
    expect(files.revision).toBe(entry.sha256.slice(0, 8));
    expect(files.revision).toMatch(/^[0-9a-f]{8}$/);
    expect(files.uri('base/h00-f0.webp')).toBe('file:///garden-art/level-2/base/h00-f0.webp');
  });

  it('gives each level its own', async () => {
    const revisions = new Set<string>();
    for (const level of [2, 3, 4, 5, 6, 7]) {
      const entry = gardenArtEntry(level);
      if (entry === null) throw new Error(`the manifest has the pack of level ${level}`);
      revisions.add((await loadGardenArtFiles(level, deviceWith(level, entry.sha256))).revision);
    }
    expect(revisions.size).toBe(6);
  });

  it('names the model alone of each level beside its pack, on the same addresses (D162)', () => {
    for (const level of [2, 3, 4, 5, 6, 7]) {
      const entry = gardenArtEntry(level);
      const model = entry?.model;
      expect(model?.file).toBe(`level-${level}.glb`);
      expect(model?.sha256).toMatch(/^[0-9a-f]{64}$/);
      // A model is a few MB, a fraction of its pack.
      expect(model?.bytes).toBeLessThan((entry?.bytes ?? 0) / 4);
      expect(model?.urls).toEqual(entry?.urls.map((url) => url.replace(/gardenpack$/, 'glb')));
    }
  });
});
