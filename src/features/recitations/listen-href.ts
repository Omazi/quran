import type { VerseRef } from '@/domain/quran';

import { listeningPreview } from './listening-preview';

/** The views of the listening sheet (D103): one sheet whose content changes, never two sheets. */
export const LISTEN_VIEWS = ['reciters', 'player', 'repeat', 'downloads'] as const;
export type ListenView = (typeof LISTEN_VIEWS)[number];

export function isListenView(value: unknown): value is ListenView {
  return LISTEN_VIEWS.some((view) => view === value);
}

/** The address of the sheet: `/listen?view=reciters&from=12:80`. */
export function listenHref({
  view,
  from,
}: {
  view: ListenView;
  from?: VerseRef;
}): `/listen?${string}` {
  const params = [`view=${view}`];
  if (from !== undefined) params.push(`from=${from.surah}:${from.verse}`);
  // A photograph's session (development and preview builds) goes on in the sheet.
  const preview = listeningPreview?.installedPreview() ?? null;
  if (preview !== null) params.push(`preview=${preview}`);
  return `/listen?${params.join('&')}`;
}
