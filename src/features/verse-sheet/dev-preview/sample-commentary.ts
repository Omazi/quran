import { CHOSEN_EDITIONS, type AvailableEdition } from '@/data/understanding';
import type { VerseRef } from '@/domain/quran';
import type { CommentaryText } from '@/domain/understanding';

import type { VerseSheetSources } from '../verse-sheet-model';

/**
 * EXAMPLE TEXTS, never shipped: the web photographs of the sheet of a verse (D99) while the real
 * texts are not in the app. Written for the mockup of 2 December 2026 (comprendre-ecouter,
 * `s-ce.js`), not taken from any source; each says so in its first words, and each signature says
 * « Exemple ». Reached only through `/verse?…&preview=sample`, in development or in a build made with
 * `EXPO_PUBLIC_STATE_PREVIEW=1` (see ../verse-sheet-preview.ts).
 */
const SAMPLE: Readonly<Record<string, CommentaryText>> = {
  'hamidullah-fr': {
    text: '[Exemple de maquette] Quand les jeunes gens se réfugièrent dans la caverne, ils dirent : « Notre Seigneur, accorde-nous de Ta part une miséricorde, et dispose pour nous une issue droite dans notre affaire. »',
    footnotes: null,
  },
  'pickthall-en': {
    text: '[Mockup sample] When the young men took refuge in the cave, they said: “Our Lord, grant us mercy from Yourself, and prepare for us a right course in our affair.”',
    footnotes: null,
  },
  'ibn-kathir-ar': {
    text: '[مثال للتصميم] اذكر حين لجأ الشبّان المؤمنون إلى الكهف خوفًا على دينهم من قومهم، فقالوا: ربنا أعطنا من عندك رحمةً تثبّتنا بها وتحفظنا من الشر، ويسّر لنا الطريق الصواب الذي يوصلنا إلى ما تحب.',
    footnotes: null,
  },
};

const EXAMPLE_MARK: Readonly<Record<string, string>> = {
  fr: 'Exemple',
  en: 'Sample',
  ar: 'مثال',
};

const SAMPLE_EDITIONS: readonly AvailableEdition[] = CHOSEN_EDITIONS.map((edition) => ({
  ...edition,
  credit: {
    ...edition.credit,
    source: `[${EXAMPLE_MARK[edition.language] ?? 'Exemple'}] ${edition.credit.source}`,
  },
  version: null,
}));

export function sampleVerseSheetSources(
  verseText: (verse: VerseRef) => Promise<string>,
): VerseSheetSources {
  return {
    editions: SAMPLE_EDITIONS,
    textOf: async (editionId) => SAMPLE[editionId] ?? null,
    verseText,
  };
}
