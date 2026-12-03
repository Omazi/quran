/**
 * The reviewed summaries of "Comprendre ce passage" (D56), and the commentaries of the sheet of a
 * verse (D99). The rules that decide what is shown are the domain's (`@/domain/understanding`);
 * this module only holds the entries and reads the bundled files.
 */
import { quranStructure } from '@/data/quran';

import { BUNDLED_COMMENTARY } from './bundled-commentary.generated';
import { createCommentaryRepository, type CommentaryRepository } from './commentary-repository';
import { CHOSEN_EDITIONS } from './editions';

export { UNDERSTANDING_ENTRIES } from './entries';
export { CHOSEN_EDITIONS, type ChosenEdition, type EditionCredit } from './editions';
export {
  createCommentaryRepository,
  type AvailableEdition,
  type BundledCommentary,
  type BundledEdition,
  type CommentaryRepository,
} from './commentary-repository';

/** The commentaries bundled with the app (none until the owner provides the files, D99). */
export const commentaryRepository: CommentaryRepository = createCommentaryRepository({
  structure: quranStructure,
  editions: CHOSEN_EDITIONS,
  bundled: BUNDLED_COMMENTARY,
});
