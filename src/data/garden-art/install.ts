/**
 * Installing the pack of a level garden on the device (docs/specs/garden-levels.md): download it
 * from the first address that answers, check its size and SHA-256 against the manifest, unpack its
 * files into the level's folder, and only then mark the level installed. A level installed from
 * another pack (an older version) is replaced. Nothing is shown from a pack that did not pass.
 *
 * D162: the unpacking goes by small batches, with a pause between them (the 3D garden on the
 * screen keeps its frames and its gestures), and it is taken up where it stopped: the checked pack
 * stays in the cache until the last file is written, and the level's folder says how many files
 * are already there (`progress.json`). An app closed meanwhile neither downloads nor writes again
 * what it had.
 *
 * The device is injected (`PackDevice`), so that the rules are tested without a file system.
 */
import { headerLength, readPackHeader, readPackIndex, type PackIndex } from './garden-pack';
import type { GardenModelEntry } from './install-model';

/** One level of the manifest (`garden-art.json`). */
export interface GardenArtEntry {
  readonly style: string;
  readonly file: string;
  readonly bytes: number;
  readonly sha256: string;
  readonly urls: readonly string[];
  /** Its 3D model alone, published beside the pack (D162); absent in an older manifest. */
  readonly model?: GardenModelEntry;
}

/** What installing needs of the device. Paths are those of the pack (`base/h00-f0.webp`). */
export interface PackDevice {
  /** Downloads `url` as the pack of `level`, replacing any earlier download. */
  download(level: number, url: string): Promise<void>;
  /** Whether a downloaded pack of `level` is in the cache (whole or not: it is checked). */
  hasPack(level: number): boolean;
  /** The size of the downloaded pack, and its SHA-256 (lowercase hexadecimal). */
  packSize(level: number): number;
  packDigest(level: number): Promise<string>;
  readPack(level: number, offset: number, length: number): Promise<Uint8Array>;
  removePack(level: number): void;
  readInstalled(level: number, path: string): Promise<Uint8Array | null>;
  writeInstalled(level: number, path: string, bytes: Uint8Array): Promise<void>;
  clearInstalled(level: number): void;
}

const STAMP = 'installed.json';
const INDEX = 'index.json';
/** How many files of which pack are already unpacked: where an unpacking cut short is taken up. */
const PROGRESS = 'progress.json';

/** How the unpacking shares the JavaScript thread with the screen (D162). */
export interface UnpackPace {
  /** Lets the screen draw and answer the finger, between two batches. */
  readonly pause?: () => Promise<void>;
  /** Files written between two pauses. */
  readonly batch?: number;
}

/** A frame's room: a timer lets the gestures, the layout and the next frame of the GL view run. */
const nextTurn = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
/**
 * 8 files, about 0.4 MB of pictures: one or two frames' worth of writing on an iPhone (measured
 * on a computer, D162: 783 files in 0.23 s; a phone, its bridge and its flash several times that).
 */
const UNPACK_BATCH = 8;

export class GardenArtUnavailableError extends Error {
  constructor(level: number, reason: string) {
    super(`The garden of level ${level} could not be installed: ${reason}`);
    this.name = 'GardenArtUnavailableError';
  }
}

function text(bytes: Uint8Array): string {
  let out = '';
  for (const byte of bytes) out += String.fromCharCode(byte);
  return out;
}

function bytesOf(value: string): Uint8Array {
  return Uint8Array.from(value, (c) => c.charCodeAt(0));
}

async function readJson(
  device: PackDevice,
  level: number,
  path: string,
): Promise<Record<string, unknown> | null> {
  const bytes = await device.readInstalled(level, path);
  if (bytes === null) return null;
  try {
    const json: unknown = JSON.parse(text(bytes));
    return typeof json === 'object' && json !== null && !Array.isArray(json)
      ? (json as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

async function installedSha(device: PackDevice, level: number): Promise<string | null> {
  const stamp = await readJson(device, level, STAMP);
  return stamp === null || stamp.sha256 === undefined ? null : String(stamp.sha256);
}

/** Whether the pack of `entry` is installed for `level`: nothing to download. */
export async function isGardenPackInstalled(
  device: PackDevice,
  level: number,
  entry: GardenArtEntry,
): Promise<boolean> {
  return (await installedSha(device, level)) === entry.sha256;
}

/** How many files of the pack `sha256` are already unpacked (0: none, or another pack's). */
async function unpackedCount(device: PackDevice, level: number, sha256: string): Promise<number> {
  const progress = await readJson(device, level, PROGRESS);
  if (progress === null || progress.sha256 !== sha256) return 0;
  const done = progress.done;
  return typeof done === 'number' && Number.isSafeInteger(done) && done > 0 ? done : 0;
}

/** Whether the pack in the cache is the one of the manifest, whole. */
async function hasCheckedPack(device: PackDevice, level: number, entry: GardenArtEntry) {
  return (
    device.hasPack(level) &&
    device.packSize(level) === entry.bytes &&
    (await device.packDigest(level)) === entry.sha256
  );
}

/** Downloads a checked copy of the pack, trying each address in turn. */
async function downloadChecked(device: PackDevice, level: number, entry: GardenArtEntry) {
  const reasons: string[] = [];
  for (const url of entry.urls) {
    try {
      await device.download(level, url);
      if (device.packSize(level) !== entry.bytes) {
        reasons.push(`${url}: ${device.packSize(level)} bytes, not ${entry.bytes}`);
      } else if ((await device.packDigest(level)) !== entry.sha256) {
        reasons.push(`${url}: not the expected file (SHA-256)`);
      } else {
        return;
      }
    } catch (error) {
      reasons.push(`${url}: ${error instanceof Error ? error.message : String(error)}`);
    }
    device.removePack(level);
  }
  throw new GardenArtUnavailableError(level, reasons.join('; ') || 'no address');
}

/**
 * Makes sure the pack of `entry` is installed for `level`, and returns its index. Throws
 * `GardenArtUnavailableError` when no address gives the expected file. An unpacking cut short
 * (the app closed, a write that failed) keeps what it wrote and the checked pack, for next time.
 */
export async function installGardenPack(
  device: PackDevice,
  level: number,
  entry: GardenArtEntry,
  { pause = nextTurn, batch = UNPACK_BATCH }: UnpackPace = {},
): Promise<PackIndex> {
  if ((await installedSha(device, level)) !== entry.sha256) {
    let done = await unpackedCount(device, level, entry.sha256);
    if (done === 0) device.clearInstalled(level);
    if (!(await hasCheckedPack(device, level, entry))) {
      // Another pack, or one cut short: what was unpacked from it may not be this one's.
      if (device.hasPack(level)) {
        device.clearInstalled(level);
        done = 0;
      }
      device.removePack(level);
      await downloadChecked(device, level, entry);
    }
    let header;
    try {
      const start = await device.readPack(level, 0, 12);
      header = readPackHeader(await device.readPack(level, 0, headerLength(start)), entry.bytes);
      if (header.level !== level) throw new GardenArtUnavailableError(level, 'another level');
    } catch (error) {
      // A checked pack that is not one, or not this level's: nothing of it is kept.
      device.clearInstalled(level);
      device.removePack(level);
      throw error;
    }
    const { entries } = header;
    for (let at = done; at < entries.length; at += 1) {
      const file = entries[at];
      if (file === undefined) break;
      await device.writeInstalled(
        level,
        file.path,
        await device.readPack(level, file.offset, file.length),
      );
      const written = at + 1;
      if (written % batch === 0 && written < entries.length) {
        await device.writeInstalled(
          level,
          PROGRESS,
          bytesOf(JSON.stringify({ sha256: entry.sha256, done: written })),
        );
        await pause();
      }
    }
    await device.writeInstalled(level, STAMP, bytesOf(JSON.stringify({ sha256: entry.sha256 })));
    device.removePack(level);
  }
  const index = await device.readInstalled(level, INDEX);
  if (index === null) throw new GardenArtUnavailableError(level, 'the pack has no index');
  return readPackIndex(index);
}
