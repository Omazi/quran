/**
 * What the introduction writes to the session journal (D52) as the person turns its pages (D66):
 * every fifth page one rests on, the pictures mounted and what they decode to, and the sound
 * players alive. The journal is written at once for each line (`noteNative`), so the line before a
 * native closure tells how much the stage held; one line in five leaves room for the gestures in
 * the journal's 30 lines.
 */

/** A line every this many pages rested on. */
export const SETTLES_PER_NOTE = 5;

export interface IntroMemory {
  readonly pictures: { readonly count: number; readonly megabytes: number };
  readonly soundPlayers: number;
}

/** The journal's line for the `settle`-th page rested on (from 1), or null when none is due. */
export function settleNote(settle: number, pageIndex: number, memory: IntroMemory): string | null {
  if (settle <= 0 || settle % SETTLES_PER_NOTE !== 0) return null;
  const { pictures, soundPlayers } = memory;
  return (
    `intro: settle ${settle} on page ${pageIndex + 1}, ${pictures.count} pictures mounted ` +
    `(~${pictures.megabytes} MB decoded), ${soundPlayers} sound players`
  );
}
