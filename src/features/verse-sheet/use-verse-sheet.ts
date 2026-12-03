import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { quranStructure } from '@/data/quran';
import type { VerseRef } from '@/domain/quran';
import { verseSheetParts, type CommentaryText, type ContentLanguage } from '@/domain/understanding';

import {
  blockViews,
  contentLanguageOf,
  verseSheetPlace,
  type VerseSheetBlockView,
  type VerseSheetPlace,
  type VerseSheetSources,
} from './verse-sheet-model';

export type VerseSheetModel = {
  readonly place: VerseSheetPlace;
  readonly language: ContentLanguage;
} & (
  | { readonly status: 'loading' }
  | { readonly status: 'error' }
  | {
      readonly status: 'ready';
      /** The verse exactly as stored. */
      readonly verseText: string;
      readonly blocks: readonly VerseSheetBlockView[];
    }
);

type Loaded =
  | { readonly status: 'loading' }
  | { readonly status: 'error' }
  | {
      readonly status: 'ready';
      readonly verseText: string;
      readonly blocks: readonly VerseSheetBlockView[];
    };

/**
 * `sources` must keep its identity between renders (a constant, or memoised): a new one loads
 * again.
 *
 * The sheet of a verse (D99): where the verse is, then its text and the blocks of the interface
 * language, loaded together (a surah's file of each edition, on demand) so that the sheet never
 * shows half of itself. A failure of any of them is an error state, never a missing block.
 */
export function useVerseSheet(verse: VerseRef, sources: VerseSheetSources): VerseSheetModel {
  const { i18n } = useTranslation();
  const language = contentLanguageOf(i18n.language);
  const { surah, verse: number } = verse;
  const place = useMemo(
    () => verseSheetPlace(quranStructure, { surah, verse: number }, language),
    [surah, number, language],
  );
  // What was loaded, and for which verse and language: anything else is still loading.
  const key = `${surah}:${number}:${language}`;
  const [loaded, setLoaded] = useState<{ readonly key: string; readonly state: Loaded } | null>(
    null,
  );

  useEffect(() => {
    let isCurrent = true;
    const ref: VerseRef = { surah, verse: number };
    const parts = verseSheetParts(language, sources.editions);
    Promise.all([
      sources.verseText(ref),
      Promise.all(
        parts.map(async (part): Promise<[string, CommentaryText | null]> => [
          part.editionId,
          await sources.textOf(part.editionId, ref),
        ]),
      ),
    ]).then(
      ([verseText, texts]) => {
        if (!isCurrent) return;
        setLoaded({
          key,
          state: {
            status: 'ready',
            verseText,
            blocks: blockViews(parts, new Map(texts), sources.editions),
          },
        });
      },
      (error: unknown) => {
        console.error(`The sheet of verse ${surah}:${number} cannot open.`, error);
        if (isCurrent) setLoaded({ key, state: { status: 'error' } });
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [key, surah, number, language, sources]);

  const state: Loaded =
    loaded !== null && loaded.key === key ? loaded.state : { status: 'loading' };
  return { place, language, ...state };
}
