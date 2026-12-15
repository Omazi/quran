import {
  forgetGardenArtFiles,
  installedGardenArtFiles,
  loadGardenArtFiles,
  loadGardenModelFiles,
  prefetchGardenModels,
  type GardenArtDevices,
} from '../index';
import type { GardenArtEntry } from '../install';
import { INDEX, samplePack, text } from '../test-support/pack-fixture';

// The project compiles without Node's type definitions (see shipped-model.ts): typed here.
const { createHash } = jest.requireActual<{
  createHash: (algorithm: string) => {
    update: (bytes: Uint8Array) => { digest: (encoding: 'hex') => string };
  };
}>('node:crypto');
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

const PACK = samplePack(3);
const MODEL = text('glTF-model'); // the garden.glb of the sample pack
const ENTRY: GardenArtEntry = {
  style: 'waterside-orchard',
  file: 'level-3.gardenpack',
  bytes: PACK.length,
  sha256: sha(PACK),
  urls: ['https://a/level-3.gardenpack'],
  model: {
    file: 'level-3.glb',
    bytes: MODEL.length,
    sha256: sha(MODEL),
    urls: ['https://a/level-3.glb'],
  },
};
const entryOf = (level: number) => (level === 3 ? ENTRY : null);

/** A phone in memory: what the network serves, what each device did. */
function phone({
  serves = {},
  installed = false,
}: {
  serves?: Record<string, Uint8Array>;
  installed?: boolean;
} = {}) {
  const downloads: string[] = [];
  let pack: Uint8Array | null = null;
  let model: Uint8Array | null = null;
  const files = new Map<string, Uint8Array>();
  const kept = new Map<string, Uint8Array>();
  if (installed) {
    files.set('installed.json', text(JSON.stringify({ sha256: ENTRY.sha256 })));
    files.set('index.json', text(JSON.stringify({ ...INDEX, level: 3 })));
    files.set('garden.glb', MODEL);
  }
  const fetch = (url: string) => {
    downloads.push(url);
    const body = serves[url];
    if (body === undefined) return Promise.reject(new Error('offline'));
    return Promise.resolve(body);
  };
  const devices: GardenArtDevices = {
    pack: {
      download: async (_level, url) => {
        pack = await fetch(url);
      },
      hasPack: () => pack !== null,
      packSize: () => pack?.length ?? 0,
      packDigest: async () => sha(pack ?? new Uint8Array()),
      readPack: async (_level, offset, length) =>
        (pack ?? new Uint8Array()).slice(offset, offset + length),
      removePack: () => {
        pack = null;
      },
      readInstalled: async (_level, path) => files.get(path) ?? null,
      writeInstalled: async (_level, path, bytes) => {
        files.set(path, bytes);
      },
      clearInstalled: () => files.clear(),
      uri: (_level, path) => `file:///level-3/${path}`,
    },
    model: {
      downloadModel: async (_level, url) => {
        model = await fetch(url);
      },
      downloadedModelSize: () => model?.length ?? 0,
      downloadedModelDigest: async () => sha(model ?? new Uint8Array()),
      discardDownloadedModel: () => {
        model = null;
      },
      keepDownloadedModel: (level, sha256) => {
        if (model !== null) kept.set(`${level}-${sha256}`, model);
        model = null;
      },
      hasKeptModel: (level, sha256) => kept.has(`${level}-${sha256}`),
      readKeptModel: async (level, sha256) => kept.get(`${level}-${sha256}`) ?? null,
    },
  };
  return { devices, downloads };
}

const bytesOf = async (buffer: Promise<ArrayBuffer>) => new Uint8Array(await buffer);
const MODEL_KEY = `level-3-model-${sha(MODEL).slice(0, 8)}`;

describe('loadGardenModelFiles (D162)', () => {
  beforeEach(() => {
    forgetGardenArtFiles();
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('downloads the model alone when the pack of the level is not on the phone', async () => {
    const { devices, downloads } = phone({ serves: { 'https://a/level-3.glb': MODEL } });
    const files = await loadGardenModelFiles(3, devices, entryOf);
    expect(downloads).toEqual(['https://a/level-3.glb']);
    expect(files.modelKey).toBe(MODEL_KEY);
    expect(await bytesOf(files.modelBytes())).toEqual(MODEL);
  });

  it('reads the model of an installed pack without downloading anything', async () => {
    const { devices, downloads } = phone({ installed: true });
    const files = await loadGardenModelFiles(3, devices, entryOf);
    expect(downloads).toEqual([]);
    expect(files.modelKey).toBe(MODEL_KEY);
    expect(await bytesOf(files.modelBytes())).toEqual(MODEL);
  });

  it('falls back on the whole pack when the model alone cannot be had', async () => {
    // The model files not published yet, or their address down: the pack holds the same model.
    const { devices, downloads } = phone({ serves: { 'https://a/level-3.gardenpack': PACK } });
    const files = await loadGardenModelFiles(3, devices, entryOf);
    expect(downloads).toEqual(['https://a/level-3.glb', 'https://a/level-3.gardenpack']);
    expect(files.modelKey).toBe(MODEL_KEY);
    expect(await bytesOf(files.modelBytes())).toEqual(MODEL);
  });

  it('shares one load between the screens, and keeps no failure', async () => {
    const offline = phone();
    const [a, b] = [
      loadGardenModelFiles(3, offline.devices, entryOf),
      loadGardenModelFiles(3, offline.devices, entryOf),
    ];
    await expect(a).rejects.toThrow();
    await expect(b).rejects.toThrow();
    expect(offline.downloads).toEqual(['https://a/level-3.glb', 'https://a/level-3.gardenpack']);
    const online = phone({ serves: { 'https://a/level-3.glb': MODEL } });
    await expect(loadGardenModelFiles(3, online.devices, entryOf)).resolves.toMatchObject({
      level: 3,
    });
  });

  it('gives the same model key to the whole pack, so the 3D garden is not read twice', async () => {
    const { devices } = phone({ installed: true });
    const art = await loadGardenArtFiles(3, devices.pack, entryOf);
    expect(art.modelKey).toBe(MODEL_KEY);
  });
});

describe('installedGardenArtFiles', () => {
  beforeEach(() => forgetGardenArtFiles());

  it('gives the pictures of a level only when its pack is already on the phone', async () => {
    const absent = phone({ serves: { 'https://a/level-3.gardenpack': PACK } });
    await expect(installedGardenArtFiles(3, absent.devices.pack, entryOf)).resolves.toBeNull();
    expect(absent.downloads).toEqual([]);
    const present = phone({ installed: true });
    const files = await installedGardenArtFiles(3, present.devices.pack, entryOf);
    expect(files?.index.style).toBe('oasis');
  });
});

describe('prefetchGardenModels (D162)', () => {
  beforeEach(() => forgetGardenArtFiles());

  it('fetches the model of each level once, never the first garden nor a level without a pack', async () => {
    const load = jest.fn(() => Promise.resolve({} as never));
    prefetchGardenModels([1, 3, 4, 3, 9], load, (level) => level === 3 || level === 4);
    prefetchGardenModels([4, 3], load, (level) => level === 3 || level === 4);
    expect(load.mock.calls).toEqual([[3], [4]]);
  });

  it('does not try again a level whose prefetch failed: a screen that shows it will', async () => {
    const load = jest.fn(() => Promise.reject(new Error('offline')));
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    prefetchGardenModels([3], load, () => true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    prefetchGardenModels([3], load, () => true);
    expect(load).toHaveBeenCalledTimes(1);
    jest.restoreAllMocks();
  });
});
