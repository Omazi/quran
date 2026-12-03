/**
 * The reviewed summaries of "Comprendre ce passage" (D56), and the commentaries of the sheet of a
 * verse (D99). The rules that decide what is shown are the domain's (`@/domain/understanding`);
 * this module only holds the entries and reads the bundled files.
 */
import { quranStructure } from '@/data/quran';

import { BUNDLED_COMMENTARY } from './bundled-commentary.generated';
import { createCommentaryRepository, type CommentaryRepository } from './commentary-repository';
import { deviceCommentaryFiles } from './device-commentary-files';
import { DOWNLOADED_EDITIONS, downloadedSurahs } from './downloaded-commentary';
import { CHOSEN_EDITIONS } from './editions';

export { UNDERSTANDING_ENTRIES } from './entries';
export { CHOSEN_EDITIONS, type ChosenEdition, type EditionCredit } from './editions';
export {
  createCommentaryRepository,
  type AvailableEdition,
  type BundledCommentary,
  type BundledEdition,
  type CommentaryRepository,
  type DownloadedEditionSource,
} from './commentary-repository';
export {
  CommentaryUnavailableError,
  DOWNLOADED_EDITIONS,
  downloadedSurahs,
  storedPathOf,
  type CommentaryFilesPort,
  type DownloadedEdition,
  type DownloadedSurahs,
} from './downloaded-commentary';

/**
 * The commentaries of the app (D99, « Données du 3 décembre »): Rashid Maach in French, inside the
 * app; Ibn Kathir in Arabic, downloaded a surah at a time from the GitHub Release and kept in the
 * app's private storage.
 */
export const commentaryRepository: CommentaryRepository = createCommentaryRepository({
  structure: quranStructure,
  editions: CHOSEN_EDITIONS,
  bundled: BUNDLED_COMMENTARY,
  downloaded: Object.fromEntries(
    DOWNLOADED_EDITIONS.map((edition) => [
      edition.id,
      { version: edition.version, surahs: downloadedSurahs(edition, deviceCommentaryFiles) },
    ]),
  ),
});
