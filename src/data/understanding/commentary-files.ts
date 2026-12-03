import type { CommentaryText } from '@/domain/understanding';

/**
 * One file of `assets/understanding/<edition>/<surah>.json`, as tools/understanding-data writes
 * it: `{ "edition": "hamidullah-fr", "surah": 103, "verses": [["text"], ["text", "notes"], []] }`,
 * one line per verse; an empty line when the edition says nothing at that verse. The text is the
 * source's, untouched.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function corrupted(what: string): Error {
  return new TypeError(
    `Corrupted commentary file: ${what}. Regenerate it with tools/understanding-data/build.py.`,
  );
}

/** Checks a file against the edition and the surah asked; returns one entry per verse. */
export function readCommentaryFile(
  raw: unknown,
  editionId: string,
  surah: number,
  verseCount: number,
): readonly (CommentaryText | null)[] {
  if (!isRecord(raw)) throw corrupted('not an object');
  if (raw.edition !== editionId) throw corrupted(`the edition is not "${editionId}"`);
  if (raw.surah !== surah) throw corrupted(`the surah is not ${surah}`);
  const { verses } = raw;
  if (!Array.isArray(verses) || verses.length !== verseCount) {
    throw corrupted(`surah ${surah} does not have its ${verseCount} verses`);
  }
  return verses.map((line: unknown, index): CommentaryText | null => {
    const isText = (value: unknown) => typeof value === 'string';
    if (!Array.isArray(line) || line.length > 2 || !line.every(isText)) {
      throw corrupted(`verse ${index + 1} of surah ${surah} is not one or two texts`);
    }
    const [text, footnotes] = line as string[];
    if (text === undefined || text === '') return null;
    return { text, footnotes: footnotes === undefined || footnotes === '' ? null : footnotes };
  });
}
