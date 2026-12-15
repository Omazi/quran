import { GardenArtUnavailableError } from '../install';
import { installGardenModel, type ModelDevice } from '../install-model';
import { text } from '../test-support/pack-fixture';

// The project compiles without Node's type definitions (see shipped-model.ts): typed here.
const { createHash } = jest.requireActual<{
  createHash: (algorithm: string) => {
    update: (bytes: Uint8Array) => { digest: (encoding: 'hex') => string };
  };
}>('node:crypto');

const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

/** A device in memory: what each address serves, the model downloaded, the models kept. */
function fakeDevice(served: Record<string, Uint8Array | Error>) {
  const downloads: string[] = [];
  let downloaded: Uint8Array | null = null;
  const kept = new Map<string, Uint8Array>();
  const device: ModelDevice = {
    async downloadModel(_level, url) {
      downloads.push(url);
      const body = served[url];
      if (body === undefined || body instanceof Error) throw body ?? new Error('404');
      downloaded = body;
    },
    downloadedModelSize: () => downloaded?.length ?? 0,
    downloadedModelDigest: async () => sha(downloaded ?? new Uint8Array()),
    discardDownloadedModel: () => {
      downloaded = null;
    },
    keepDownloadedModel(level, sha256) {
      for (const name of [...kept.keys()]) if (name.startsWith(`${level}-`)) kept.delete(name);
      if (downloaded !== null) kept.set(`${level}-${sha256}`, downloaded);
      downloaded = null;
    },
    hasKeptModel: (level, sha256) => kept.has(`${level}-${sha256}`),
    readKeptModel: async (level, sha256) => kept.get(`${level}-${sha256}`) ?? null,
  };
  return { device, downloads, kept, hasDownload: () => downloaded !== null };
}

const MODEL = text('glTF-level-3');
const entry = (urls: string[], bytes = MODEL) => ({
  file: 'level-3.glb',
  bytes: bytes.length,
  sha256: sha(bytes),
  urls,
});

describe('installGardenModel', () => {
  it('downloads the model alone, checks it, and keeps it under its SHA-256', async () => {
    const fake = fakeDevice({ 'https://a/level-3.glb': MODEL });
    await installGardenModel(fake.device, 3, entry(['https://a/level-3.glb']));
    expect(await fake.device.readKeptModel(3, sha(MODEL))).toEqual(MODEL);
    expect(fake.hasDownload()).toBe(false);
  });

  it('does not download again a model already kept', async () => {
    const fake = fakeDevice({ 'https://a/level-3.glb': MODEL });
    await installGardenModel(fake.device, 3, entry(['https://a/level-3.glb']));
    await installGardenModel(fake.device, 3, entry(['https://a/level-3.glb']));
    expect(fake.downloads).toHaveLength(1);
  });

  it('replaces the model kept from an older garden of the level', async () => {
    const fake = fakeDevice({ 'https://a/level-3.glb': MODEL });
    fake.kept.set('3-an-older-model', text('glTF-old'));
    await installGardenModel(fake.device, 3, entry(['https://a/level-3.glb']));
    expect([...fake.kept.keys()]).toEqual([`3-${sha(MODEL)}`]);
  });

  it('tries the next address when a copy is not the expected file', async () => {
    const tampered = MODEL.slice();
    tampered[0] = (tampered[0] ?? 0) ^ 1;
    const fake = fakeDevice({ 'https://bad/m': tampered, 'https://good/m': MODEL });
    await installGardenModel(fake.device, 3, entry(['https://bad/m', 'https://good/m']));
    expect(fake.downloads).toEqual(['https://bad/m', 'https://good/m']);
    expect(fake.device.hasKeptModel(3, sha(MODEL))).toBe(true);
  });

  it('keeps nothing when no address gives the expected file', async () => {
    const fake = fakeDevice({
      'https://short/m': MODEL.slice(1),
      'https://down/m': new Error('offline'),
    });
    await expect(
      installGardenModel(fake.device, 3, entry(['https://short/m', 'https://down/m'])),
    ).rejects.toBeInstanceOf(GardenArtUnavailableError);
    expect(fake.kept.size).toBe(0);
    expect(fake.hasDownload()).toBe(false);
  });
});
