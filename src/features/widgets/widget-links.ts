/**
 * Where each touch of a widget leads (recommandation.md, section 7). The links are written by the
 * app into the snapshot and into the verse list, so that the Swift side builds no address itself.
 * Every address is a route of src/app.
 *
 * The mockup wrote `from=widget`; the reader already reads `from` (the verse a followed recitation
 * starts from, `/reader/[page]`), so the mark is `source=widget`. Deviation written in D80.
 */
import { parseVerseKey } from '@/domain/quran';

import { WIDGET_LINK_SOURCE } from './config';

/** The app's scheme (app.json › scheme). */
export const APP_SCHEME = 'quranapp';

const PAGE_COUNT = 604;

function assertPage(page: number): void {
  if (!Number.isInteger(page) || page < 1 || page > PAGE_COUNT) {
    throw new RangeError(`A widget link needs a page from 1 to ${PAGE_COUNT}, got ${page}`);
  }
}

/** The home screen, on the garden: « Mon jardin » medium and large, outside the button. */
export function homeLink(): string {
  return `${APP_SCHEME}://?source=${WIDGET_LINK_SOURCE}`;
}

/** The reader on the page to resume: the small garden, the button « Lire », the Lock Screen. */
export function readerLink(page: number): string {
  assertPage(page);
  return `${APP_SCHEME}://reader/${page}?source=${WIDGET_LINK_SOURCE}`;
}

/** The reader on a verse, at the reading line (`?verse=`, D56): « Verset du jour ». */
export function verseLink(page: number, key: string): string {
  assertPage(page);
  const { surah, verse } = parseVerseKey(key);
  return `${APP_SCHEME}://reader/${page}?verse=${surah}:${verse}&source=${WIDGET_LINK_SOURCE}`;
}
