/**
 * The gardens of levels 2 to 7 (D46, docs/specs/garden-levels.md): not in the app, downloaded
 * when a level needs one, from the addresses of the manifest (`garden-art.json`, written by
 * tools/garden-3d/pack.mjs), checked against its SHA-256, then kept on the device.
 *
 * D162: two things can be had of a level. Its 3D model alone (`loadGardenModelFiles`, about 6 MB):
 * what the 3D garden of a friend's page, of the viewer and of the home draws. Its whole pack
 * (`loadGardenArtFiles`, 25 to 37 MB): the model and the pictures (still picture, thumbnails,
 * widget). One download at a time on the network, a model before the packs that wait.
 */
import { createDownloadQueue } from './download-queue';
import { deviceGardenFiles, deviceGardenModels, type DeviceGardenFiles } from './device-files';
import manifest from './garden-art.json';
import { type PackIndex } from './garden-pack';
import { installGardenPack, isGardenPackInstalled, type GardenArtEntry } from './install';
import { installGardenModel, type ModelDevice } from './install-model';

export { GardenPackError, readPackHeader, readPackIndex } from './garden-pack';
export type { PackIndex, PackSprite } from './garden-pack';
export { GardenArtUnavailableError, installGardenPack } from './install';
export type { GardenArtEntry, PackDevice, UnpackPace } from './install';
export { installGardenModel } from './install-model';
export type { GardenModelEntry, ModelDevice } from './install-model';

const LEVELS: Readonly<Record<string, GardenArtEntry>> = manifest.levels;

/** The pack of a level in the manifest, or null (level 1 ships with the app). */
export function gardenArtEntry(level: number): GardenArtEntry | null {
  return LEVELS[String(level)] ?? null;
}

type EntryOf = (level: number) => GardenArtEntry | null;

/** How much of a SHA-256 tells a file from another of the same level. */
const REVISION_LENGTH = 8;

/**
 * What tells the 3D model of a level from another: the start of its own SHA-256 when the manifest
 * has the model alone, else the pack's. The same for the model alone and for the whole pack, which
 * hold the same file: the 3D garden is not read again when the pictures arrive after its model.
 */
function modelKeyOf(level: number, entry: GardenArtEntry): string {
  return entry.model === undefined
    ? `level-${level}-${entry.sha256.slice(0, REVISION_LENGTH)}`
    : `level-${level}-model-${entry.model.sha256.slice(0, REVISION_LENGTH)}`;
}

/** The 3D model of a level garden, on the device. */
export interface GardenModelFiles {
  readonly level: number;
  /** What tells this model from another (`GardenArt.modelKey`). */
  readonly modelKey: string;
  /** The bytes of its baked 3D garden. */
  modelBytes(): Promise<ArrayBuffer>;
}

/** An installed level garden: what its pack holds, and where its files are. */
export interface GardenArtFiles extends GardenModelFiles {
  /** What tells this pack from another of the same level: the start of its SHA-256. */
  readonly revision: string;
  readonly index: PackIndex;
  /** The address of a file of the pack (`base/h00-f0.webp`), for an image view. */
  uri(path: string): string;
}

/** Where the level gardens are kept: the packs and their pictures, the models alone. */
export interface GardenArtDevices {
  readonly pack: DeviceGardenFiles;
  readonly model: ModelDevice;
}

const DEVICES: GardenArtDevices = { pack: deviceGardenFiles, model: deviceGardenModels };

const queue = createDownloadQueue();
const loading = new Map<number, Promise<GardenArtFiles>>();
const loadingModels = new Map<number, Promise<GardenModelFiles>>();
const prefetched = new Set<number>();

/** The same device, its downloads waiting their turn on the network. */
function queuedPack(device: DeviceGardenFiles): DeviceGardenFiles {
  return {
    ...device,
    download: (level, url) => {
      packDownloads += 1;
      return queue.run('pack', () => device.download(level, url));
    },
  };
}

/** How many downloads of a whole pack this run of the app has started (D163, the iOS check). */
let packDownloads = 0;

export function gardenPackDownloadsStarted(): number {
  return packDownloads;
}

function queuedModel(device: ModelDevice): ModelDevice {
  return {
    ...device,
    downloadModel: (level, url) => queue.run('model', () => device.downloadModel(level, url)),
  };
}

function bufferOf(bytes: Uint8Array): ArrayBuffer {
  return bytes.slice().buffer;
}

function packFiles(
  level: number,
  entry: GardenArtEntry,
  index: PackIndex,
  device: DeviceGardenFiles,
): GardenArtFiles {
  return {
    level,
    revision: entry.sha256.slice(0, REVISION_LENGTH),
    modelKey: modelKeyOf(level, entry),
    index,
    uri: (path) => device.uri(level, path),
    modelBytes: async () => {
      const bytes = await device.readInstalled(level, 'garden.glb');
      if (bytes === null) throw new Error(`The garden of level ${level} has no model`);
      return bufferOf(bytes);
    },
  };
}

/**
 * The garden of `level`, installed if it was not: one download per level, shared by every screen.
 * A failure is not kept, so that a later screen can try again (no network, a server down).
 */
export function loadGardenArtFiles(
  level: number,
  device: DeviceGardenFiles = deviceGardenFiles,
  entryOf: EntryOf = gardenArtEntry,
): Promise<GardenArtFiles> {
  const entry = entryOf(level);
  if (entry === null) return Promise.reject(new Error(`No garden pack for level ${level}`));
  let promise = loading.get(level);
  if (promise === undefined) {
    promise = installGardenPack(queuedPack(device), level, entry).then((index) =>
      packFiles(level, entry, index, device),
    );
    promise.catch(() => loading.delete(level));
    loading.set(level, promise);
  }
  return promise;
}

/** The pictures of `level` if its pack is already on the device; null otherwise (nothing downloaded). */
export async function installedGardenArtFiles(
  level: number,
  device: DeviceGardenFiles = deviceGardenFiles,
  entryOf: EntryOf = gardenArtEntry,
): Promise<GardenArtFiles | null> {
  const entry = entryOf(level);
  if (entry === null || !(await isGardenPackInstalled(device, level, entry))) return null;
  return loadGardenArtFiles(level, device, entryOf);
}

async function installModelFiles(
  level: number,
  entry: GardenArtEntry,
  devices: GardenArtDevices,
  entryOf: EntryOf,
): Promise<GardenModelFiles> {
  const fromPack = (files: GardenArtFiles): GardenModelFiles => ({
    level,
    modelKey: files.modelKey,
    modelBytes: () => files.modelBytes(),
  });
  const installed = await installedGardenArtFiles(level, devices.pack, entryOf);
  if (installed !== null) return fromPack(installed);
  const { model } = entry;
  if (model !== undefined) {
    try {
      await installGardenModel(queuedModel(devices.model), level, model);
      return {
        level,
        modelKey: modelKeyOf(level, entry),
        modelBytes: async () => {
          const bytes = await devices.model.readKeptModel(level, model.sha256);
          if (bytes === null) throw new Error(`The model of level ${level} is gone`);
          return bufferOf(bytes);
        },
      };
    } catch (error) {
      console.warn(`The model of level ${level} alone could not be had; its whole pack is.`, error);
    }
  }
  return fromPack(await loadGardenArtFiles(level, devices.pack, entryOf));
}

/**
 * The 3D model of `level` (D162): the model of its pack when the pack is on the device, else the
 * model alone, downloaded and checked; the whole pack only when the model alone cannot be had.
 * One load per level, shared by every screen; a failure is not kept.
 */
export function loadGardenModelFiles(
  level: number,
  devices: GardenArtDevices = DEVICES,
  entryOf: EntryOf = gardenArtEntry,
): Promise<GardenModelFiles> {
  const entry = entryOf(level);
  if (entry === null) return Promise.reject(new Error(`No garden model for level ${level}`));
  let promise = loadingModels.get(level);
  if (promise === undefined) {
    promise = installModelFiles(level, entry, devices, entryOf);
    promise.catch(() => loadingModels.delete(level));
    loadingModels.set(level, promise);
  }
  return promise;
}

/**
 * Fetches ahead, in the background, the 3D models of these levels (D162): the friends' as soon as
 * their list is known, the person's next one before their khatma ends. Models only (about 6 MB
 * each), once per level while the app runs: a level whose prefetch failed is tried again only by
 * a screen that shows it.
 */
export function prefetchGardenModels(
  levels: readonly number[],
  load: (level: number) => Promise<GardenModelFiles> = loadGardenModelFiles,
  hasPack: (level: number) => boolean = (level) => gardenArtEntry(level) !== null,
): void {
  for (const level of levels) {
    if (prefetched.has(level) || !hasPack(level)) continue;
    prefetched.add(level);
    load(level).catch((error: unknown) =>
      console.warn(`The garden of level ${level} was not fetched ahead.`, error),
    );
  }
}

/** For tests: forget the gardens loaded and fetched ahead. */
export function forgetGardenArtFiles(): void {
  loading.clear();
  loadingModels.clear();
  prefetched.clear();
}
