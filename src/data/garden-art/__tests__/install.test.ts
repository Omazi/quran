import { GardenArtUnavailableError, installGardenPack, type PackDevice } from '../install';
import { encodePack, INDEX, samplePack, text } from '../test-support/pack-fixture';

// The project compiles without Node's type definitions (see shipped-model.ts): typed here.
const { createHash } = jest.requireActual<{
  createHash: (algorithm: string) => {
    update: (bytes: Uint8Array) => { digest: (encoding: 'hex') => string };
  };
}>('node:crypto');

const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

/** A device in memory: what each address serves, the pack downloaded, the files unpacked. */
function fakeDevice(served: Record<string, Uint8Array | Error>) {
  const downloads: string[] = [];
  const writes: string[] = [];
  let pack: Uint8Array | null = null;
  const files = new Map<string, Uint8Array>();
  const device: PackDevice = {
    async download(_level, url) {
      downloads.push(url);
      const body = served[url];
      if (body === undefined || body instanceof Error) throw body ?? new Error('404');
      pack = body;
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
      writes.push(path);
      files.set(path, bytes);
    },
    clearInstalled: () => files.clear(),
  };
  const damagePack = () => {
    pack = pack === null ? null : pack.slice(0, pack.length - 1);
  };
  return { device, downloads, writes, files, hasPack: () => pack !== null, damagePack };
}

const PACK = samplePack(2);
const entry = (urls: string[], bytes = PACK) => ({
  style: 'oasis',
  file: 'level-2.gardenpack',
  bytes: bytes.length,
  sha256: sha(bytes),
  urls,
});

describe('installGardenPack', () => {
  it('downloads, checks and unpacks a pack, then marks the level installed', async () => {
    const fake = fakeDevice({ 'https://a/level-2': PACK });
    const index = await installGardenPack(fake.device, 2, entry(['https://a/level-2']));
    expect(index.style).toBe('oasis');
    expect([...fake.files.keys()].sort()).toEqual([
      'base/h00-f0.webp',
      'garden.glb',
      'index.json',
      'installed.json',
    ]);
    expect(fake.hasPack()).toBe(false); // the download is not kept once unpacked
  });

  it('does not download again a level installed from the same pack', async () => {
    const fake = fakeDevice({ 'https://a/level-2': PACK });
    await installGardenPack(fake.device, 2, entry(['https://a/level-2']));
    await installGardenPack(fake.device, 2, entry(['https://a/level-2']));
    expect(fake.downloads).toHaveLength(1);
  });

  it('replaces a level installed from another pack (an older version of the garden)', async () => {
    const fake = fakeDevice({ 'https://a/level-2': PACK });
    await installGardenPack(fake.device, 2, entry(['https://a/level-2']));
    fake.files.set('installed.json', new TextEncoder().encode('{"sha256":"an-older-pack"}'));
    fake.files.set('base/stale.webp', new Uint8Array([1]));
    await installGardenPack(fake.device, 2, entry(['https://a/level-2']));
    expect(fake.downloads).toHaveLength(2);
    expect(fake.files.has('base/stale.webp')).toBe(false);
  });

  it('tries the next address when a copy is not the expected file', async () => {
    const tampered = PACK.slice();
    tampered[tampered.length - 1] = (tampered[tampered.length - 1] ?? 0) ^ 1;
    const fake = fakeDevice({ 'https://bad/x': tampered, 'https://good/x': PACK });
    await installGardenPack(fake.device, 2, entry(['https://bad/x', 'https://good/x']));
    expect(fake.downloads).toEqual(['https://bad/x', 'https://good/x']);
    expect(fake.files.has('installed.json')).toBe(true);
  });

  it('installs nothing when no address gives the expected file', async () => {
    const fake = fakeDevice({
      'https://bad/x': samplePack(3),
      'https://down/x': new Error('offline'),
    });
    await expect(
      installGardenPack(fake.device, 2, entry(['https://bad/x', 'https://down/x'])),
    ).rejects.toBeInstanceOf(GardenArtUnavailableError);
    expect(fake.files.size).toBe(0);
    expect(fake.hasPack()).toBe(false);
  });

  it('refuses a checked pack that holds another level', async () => {
    const other = samplePack(3);
    const fake = fakeDevice({ 'https://a/x': other });
    await expect(installGardenPack(fake.device, 2, entry(['https://a/x'], other))).rejects.toThrow(
      /another level/,
    );
    expect(fake.files.size).toBe(0);
  });

  it('unpacks in small batches and lets the screen draw between them', async () => {
    // D162: 783 files written one after the other, without a pause, kept the 3D garden waiting.
    const many = encodePack(2, [
      { path: 'index.json', bytes: text(JSON.stringify(INDEX)) },
      ...Array.from({ length: 20 }, (_, i) => ({
        path: `water/w${String(i).padStart(2, '0')}.webp`,
        bytes: text(`water-${i}`),
      })),
    ]);
    const fake = fakeDevice({ 'https://a/x': many });
    const pauses: number[] = [];
    await installGardenPack(fake.device, 2, entry(['https://a/x'], many), {
      pause: async () => {
        pauses.push(fake.writes.length);
      },
      batch: 8,
    });
    // 21 files: a pause after the 8th and the 16th, none once all are written.
    expect(pauses).toEqual([8 + 1, 16 + 2]);
  });

  it('takes up an unpacking cut short where it stopped, without downloading again', async () => {
    // D162: the app closed during the unpacking started again from nothing, download included.
    const many = encodePack(2, [
      { path: 'index.json', bytes: text(JSON.stringify(INDEX)) },
      ...Array.from({ length: 20 }, (_, i) => ({
        path: `water/w${String(i).padStart(2, '0')}.webp`,
        bytes: text(`water-${i}`),
      })),
    ]);
    const fake = fakeDevice({ 'https://a/x': many });
    const write = fake.device.writeInstalled;
    let left = 17;
    fake.device.writeInstalled = async (level, path, bytes) => {
      if (path.startsWith('water/') && left-- === 0) throw new Error('the app was closed');
      await write(level, path, bytes);
    };
    await expect(
      installGardenPack(fake.device, 2, entry(['https://a/x'], many), { batch: 8 }),
    ).rejects.toThrow('the app was closed');
    expect(fake.files.has('installed.json')).toBe(false);

    fake.device.writeInstalled = write;
    const before = fake.writes.length;
    const index = await installGardenPack(fake.device, 2, entry(['https://a/x'], many), {
      batch: 8,
    });
    expect(index.style).toBe('oasis');
    expect(fake.downloads).toEqual(['https://a/x']);
    // The 16 first files were recorded as written: only the 5 others, then the stamp.
    const again = fake.writes.slice(before).filter((path) => !path.endsWith('.json'));
    expect(again).toEqual([
      'water/w15.webp',
      'water/w16.webp',
      'water/w17.webp',
      'water/w18.webp',
      'water/w19.webp',
    ]);
    expect(fake.files.get('water/w03.webp')).toEqual(text('water-3'));
    expect(fake.hasPack()).toBe(false);
  });

  it('downloads again a kept pack that is not the expected file any more', async () => {
    const fake = fakeDevice({ 'https://a/level-2': PACK });
    const closed = async () => {
      throw new Error('the app was closed');
    };
    await expect(
      installGardenPack(fake.device, 2, entry(['https://a/level-2']), { pause: closed, batch: 1 }),
    ).rejects.toThrow('the app was closed');
    expect(fake.hasPack()).toBe(true);
    // A kept pack cut by the system meanwhile: checked again, then replaced by a new download.
    fake.damagePack();
    await installGardenPack(fake.device, 2, entry(['https://a/level-2']));
    expect(fake.downloads).toHaveLength(2);
    expect(fake.files.has('installed.json')).toBe(true);
  });
});
