/**
 * The 3D model of a level garden, alone (D162): the 3D garden needs its `garden.glb` only (about
 * 6 MB), not the whole pack of its level (25 to 37 MB with the pictures). The model is published
 * beside the packs (`level-N.glb`, tools/garden-3d/pack.mjs), with its size and SHA-256 in the
 * manifest; it is downloaded from the first address that answers, checked, then kept under its
 * SHA-256, so that a model of another version is never taken for it. Nothing is kept from a copy
 * that did not pass.
 *
 * The device is injected (`ModelDevice`), so that the rules are tested without a file system.
 */
import { GardenArtUnavailableError } from './install';

/** The model of a level in the manifest (`garden-art.json`, `levels.N.model`). */
export interface GardenModelEntry {
  readonly file: string;
  readonly bytes: number;
  readonly sha256: string;
  readonly urls: readonly string[];
}

/** What keeping a model needs of the device. */
export interface ModelDevice {
  /** Downloads `url` as the model of `level`, replacing any earlier download. */
  downloadModel(level: number, url: string): Promise<void>;
  /** The size of the downloaded model, and its SHA-256 (lowercase hexadecimal). */
  downloadedModelSize(level: number): number;
  downloadedModelDigest(level: number): Promise<string>;
  discardDownloadedModel(level: number): void;
  /** Keeps the checked download as the model `sha256` of `level`; any other of the level goes. */
  keepDownloadedModel(level: number, sha256: string): void;
  hasKeptModel(level: number, sha256: string): boolean;
  readKeptModel(level: number, sha256: string): Promise<Uint8Array | null>;
}

/**
 * Makes sure the model of `entry` is kept for `level`. Throws `GardenArtUnavailableError` when no
 * address gives the expected file.
 */
export async function installGardenModel(
  device: ModelDevice,
  level: number,
  entry: GardenModelEntry,
): Promise<void> {
  if (device.hasKeptModel(level, entry.sha256)) return;
  const reasons: string[] = [];
  for (const url of entry.urls) {
    try {
      await device.downloadModel(level, url);
      if (device.downloadedModelSize(level) !== entry.bytes) {
        reasons.push(`${url}: ${device.downloadedModelSize(level)} bytes, not ${entry.bytes}`);
      } else if ((await device.downloadedModelDigest(level)) !== entry.sha256) {
        reasons.push(`${url}: not the expected file (SHA-256)`);
      } else {
        device.keepDownloadedModel(level, entry.sha256);
        return;
      }
    } catch (error) {
      reasons.push(`${url}: ${error instanceof Error ? error.message : String(error)}`);
    }
    device.discardDownloadedModel(level);
  }
  throw new GardenArtUnavailableError(level, reasons.join('; ') || 'no address');
}
