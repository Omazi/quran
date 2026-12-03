import { Directory, File, Paths } from 'expo-file-system';

import type { CommentaryFilesPort } from './downloaded-commentary';

const parentOf = (path: string) => path.slice(0, path.lastIndexOf('/'));

/**
 * The downloaded commentaries on the phone, with expo-file-system (MIT), in the app's documents
 * folder: the private storage of the app, never shown to the Files app or to other apps (no
 * `UIFileSharingEnabled` in app.json), as the recordings of the reciters (D102, rule 9).
 *
 * Not unit tested (native module); its logic is in downloaded-commentary.ts, tested with a memory.
 */
export const deviceCommentaryFiles: CommentaryFilesPort = {
  exists: (path) => new File(Paths.document, path).exists,

  readText: (path) => new File(Paths.document, path).text(),

  async download(url, path) {
    new Directory(Paths.document, parentOf(path)).create({ intermediates: true, idempotent: true });
    const target = new File(Paths.document, path);
    if (target.exists) target.delete();
    await File.downloadFileAsync(url, target);
  },

  bytes: (path) => new File(Paths.document, path).bytes(),

  async move(from, to) {
    await new File(Paths.document, from).move(new File(Paths.document, to), { overwrite: true });
  },

  remove(path) {
    const file = new File(Paths.document, path);
    if (file.exists) file.delete();
  },
};
