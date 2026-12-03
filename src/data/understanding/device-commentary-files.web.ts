import type { CommentaryFilesPort } from './downloaded-commentary';

const kept = new Map<string, Uint8Array>();

/**
 * The web build (photographs and previews only, never shipped): no private storage, so a
 * downloaded surah is kept in memory for the session. The download itself is the same request.
 */
export const deviceCommentaryFiles: CommentaryFilesPort = {
  exists: (path) => kept.has(path),

  async readText(path) {
    const bytes = kept.get(path);
    if (bytes === undefined) throw new Error(`No file ${path}`);
    return new TextDecoder().decode(bytes);
  },

  async download(url, path) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
    kept.set(path, new Uint8Array(await response.arrayBuffer()));
  },

  bytes: async (path) => kept.get(path) ?? new Uint8Array(),

  async move(from, to) {
    const bytes = kept.get(from);
    if (bytes === undefined) throw new Error(`No file ${from}`);
    kept.delete(from);
    kept.set(to, bytes);
  },

  remove(path) {
    kept.delete(path);
  },
};
