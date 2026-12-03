import { Directory, File, Paths } from 'expo-file-system';

import type { RecitationFilesPort } from './recitation-downloads';

/** A file is written under this name while it downloads, then renamed: a cut leaves no half file. */
const PART_SUFFIX = '.part';
const RECORDING_SUFFIX = '.mp3';

const parentOf = (path: string) => path.slice(0, path.lastIndexOf('/'));

/**
 * The recordings on the phone, with expo-file-system (MIT), in the app's documents folder: the
 * private storage of the app, which iOS does not show to the Files app or to other apps (no
 * `UIFileSharingEnabled` in app.json). Rule 9 of docs/specs/recitations.md.
 *
 * Not unit tested (native module); its logic is in recitation-downloads.ts, tested with a memory.
 */
export const deviceRecitationFiles: RecitationFilesPort = {
  get privateRoot() {
    const root = Paths.document.uri;
    return root.endsWith('/') ? root : `${root}/`;
  },

  exists: (path) => new File(Paths.document, path).exists,

  async download(url, path) {
    new Directory(Paths.document, parentOf(path)).create({ intermediates: true, idempotent: true });
    const part = new File(Paths.document, `${path}${PART_SUFFIX}`);
    if (part.exists) part.delete();
    await File.downloadFileAsync(url, part);
    await part.move(new File(Paths.document, path), { overwrite: true });
  },

  remove(path) {
    const file = new File(Paths.document, path);
    if (file.exists) {
      file.delete();
      return;
    }
    const directory = new Directory(Paths.document, path);
    if (directory.exists) directory.delete();
  },

  listNames(folder) {
    const directory = new Directory(Paths.document, folder);
    if (!directory.exists) return [];
    return directory
      .list()
      .filter((entry): entry is File => entry instanceof File)
      .map((file) => file.name)
      .filter((name) => name.endsWith(RECORDING_SUFFIX));
  },

  availableBytes: () => Paths.availableDiskSpace,

  uriOf: (path) => new File(Paths.document, path).uri,
};
