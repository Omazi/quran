import { Directory, File, FileMode, Paths } from 'expo-file-system';

import type { PackDevice } from './install';
import type { ModelDevice } from './install-model';

/**
 * The garden packs on a phone: a pack is downloaded into the cache, checked, then unpacked into
 * the documents folder (`garden-art/level-N/`), where it stays: a level garden is downloaded once.
 */
const levelDirectory = (level: number) =>
  new Directory(Paths.document, 'garden-art', `level-${level}`);
const packFile = (level: number) => new File(Paths.cache, `garden-level-${level}.gardenpack`);

export interface DeviceGardenFiles extends PackDevice {
  /** Where the image view and the 3D garden read an unpacked file. */
  uri(level: number, path: string): string;
}

export const deviceGardenFiles: DeviceGardenFiles = {
  async download(level, url) {
    const file = packFile(level);
    if (file.exists) file.delete();
    await File.downloadFileAsync(url, file);
  },
  hasPack: (level) => packFile(level).exists,
  packSize: (level) => packFile(level).size,
  packDigest: (level) => packFile(level).digest('SHA-256'),
  async readPack(level, offset, length) {
    const handle = packFile(level).open(FileMode.ReadOnly);
    try {
      handle.offset = offset;
      return await handle.readBytes(length);
    } finally {
      handle.close();
    }
  },
  removePack(level) {
    const file = packFile(level);
    if (file.exists) file.delete();
  },
  async readInstalled(level, path) {
    const file = new File(levelDirectory(level), path);
    return file.exists ? file.bytes() : null;
  },
  async writeInstalled(level, path, bytes) {
    const file = new File(levelDirectory(level), path);
    file.create({ intermediates: true, overwrite: true });
    await file.write(bytes);
  },
  clearInstalled(level) {
    const directory = levelDirectory(level);
    if (directory.exists) directory.delete();
  },
  uri: (level, path) => new File(levelDirectory(level), path).uri,
};

/**
 * The models alone (D162): downloaded into the cache, checked, then moved into the documents
 * folder under their SHA-256 (`garden-art/models/level-N-<sha256>.glb`), where they stay. A move
 * within the app's own folders is one rename: an app closed meanwhile leaves either no model or
 * the whole one.
 */
const modelDirectory = () => new Directory(Paths.document, 'garden-art', 'models');
const keptModel = (level: number, sha256: string) =>
  new File(modelDirectory(), `level-${level}-${sha256}.glb`);
const downloadedModel = (level: number) => new File(Paths.cache, `garden-level-${level}.glb`);

export const deviceGardenModels: ModelDevice = {
  async downloadModel(level, url) {
    const file = downloadedModel(level);
    if (file.exists) file.delete();
    await File.downloadFileAsync(url, file);
  },
  downloadedModelSize: (level) => downloadedModel(level).size,
  downloadedModelDigest: (level) => downloadedModel(level).digest('SHA-256'),
  discardDownloadedModel(level) {
    const file = downloadedModel(level);
    if (file.exists) file.delete();
  },
  keepDownloadedModel(level, sha256) {
    const directory = modelDirectory();
    if (!directory.exists) directory.create({ intermediates: true });
    for (const entry of directory.list()) {
      if (entry instanceof File && entry.name.startsWith(`level-${level}-`)) entry.delete();
    }
    downloadedModel(level).moveSync(keptModel(level, sha256));
  },
  hasKeptModel: (level, sha256) => keptModel(level, sha256).exists,
  async readKeptModel(level, sha256) {
    const file = keptModel(level, sha256);
    return file.exists ? file.bytes() : null;
  },
};
