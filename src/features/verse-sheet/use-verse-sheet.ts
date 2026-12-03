import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { CommentaryUnavailableError } from '@/data/understanding';
import { quranStructure } from '@/data/quran';
import type { VerseRef } from '@/domain/quran';
import {
  verseSheetParts,
  type CommentaryText,
  type ContentLanguage,
  type SheetPart,
} from '@/domain/understanding';

import {
  blockViews,
  contentLanguageOf,
  verseSheetPlace,
  type VerseSheetBlockView,
  type VerseSheetPendingPart,
  type VerseSheetPlace,
  type VerseSheetSources,
} from './verse-sheet-model';

type Loaded =
  | { readonly status: 'loading' }
  | { readonly status: 'error' }
  | {
      readonly status: 'ready';
      /** The verse exactly as stored. */
      readonly verseText: string;
      readonly blocks: readonly VerseSheetBlockView[];
      /** Parts whose surah is being downloaded, or could not be; shown after the blocks. */
      readonly pending: readonly VerseSheetPendingPart[];
    };

export type VerseSheetModel = {
  readonly place: VerseSheetPlace;
  readonly language: ContentLanguage;
  /** Tries again the downloads that failed. */
  readonly retry: () => void;
} & Loaded;

type Fetched = readonly [string, CommentaryText | null];

function pendingStateOf(error: unknown): VerseSheetPendingPart['state'] {
  return error instanceof CommentaryUnavailableError && error.reason === 'offline'
    ? 'offline'
    : 'failed';
}

/**
 * `sources` must keep its identity between renders (a constant, or memoised): a new one loads
 * again.
 *
 * The sheet of a verse (D99): where the verse is, then its text and the blocks of the interface
 * language. The verse and every text already on the phone load together, so that the sheet never
 * shows half of itself; a failure of any of them is an error state, never a missing block. A text
 * that must be downloaded first (Ibn Kathir, « Données du 3 décembre ») does not hold the sheet
 * back: its part says it is downloading, then shows its text, or says it is offline with a way
 * to try again.
 */
export function useVerseSheet(verse: VerseRef, sources: VerseSheetSources): VerseSheetModel {
  const { i18n } = useTranslation();
  const language = contentLanguageOf(i18n.language);
  const { surah, verse: number } = verse;
  const place = useMemo(
    () => verseSheetPlace(quranStructure, { surah, verse: number }, language),
    [surah, number, language],
  );
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((count) => count + 1), []);
  // What was loaded, and for which verse and language: anything else is still loading.
  const key = `${surah}:${number}:${language}`;
  const [loaded, setLoaded] = useState<{ readonly key: string; readonly state: Loaded } | null>(
    null,
  );

  useEffect(() => {
    let isCurrent = true;
    const ref: VerseRef = { surah, verse: number };
    const parts = verseSheetParts(language, sources.editions);
    const needsDownload = (part: SheetPart) =>
      sources.needsDownload?.(part.editionId, ref) === true;
    const now = parts.filter((part) => !needsDownload(part));
    const later = parts.filter(needsDownload);
    const fetch = async (part: SheetPart): Promise<Fetched> => [
      part.editionId,
      await sources.textOf(part.editionId, ref),
    ];
    const show = (verseText: string, texts: readonly Fetched[], pending: VerseSheetPendingPart[]) =>
      setLoaded({
        key,
        state: {
          status: 'ready',
          verseText,
          blocks: blockViews(
            parts.filter((part) => texts.some(([id]) => id === part.editionId)),
            new Map(texts),
            sources.editions,
          ),
          pending,
        },
      });

    Promise.all([sources.verseText(ref), Promise.all(now.map(fetch))]).then(
      ([verseText, texts]) => {
        if (!isCurrent) return;
        const pending = later.map((part): VerseSheetPendingPart => ({
          ...part,
          state: 'downloading',
        }));
        show(verseText, texts, pending);
        if (later.length === 0) return;
        const results = later.map((part) =>
          fetch(part).then(
            (fetched) => ({ fetched }),
            (error: unknown) => {
              console.warn(`${part.editionId} for ${surah}:${number} is not available.`, error);
              return { failed: { ...part, state: pendingStateOf(error) } };
            },
          ),
        );
        void Promise.all(results).then((outcomes) => {
          if (!isCurrent) return;
          const downloaded: Fetched[] = [];
          const failed: VerseSheetPendingPart[] = [];
          for (const outcome of outcomes) {
            if ('fetched' in outcome) downloaded.push(outcome.fetched);
            else failed.push(outcome.failed);
          }
          show(verseText, [...texts, ...downloaded], failed);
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
  }, [key, surah, number, language, sources, attempt]);

  const state: Loaded =
    loaded !== null && loaded.key === key ? loaded.state : { status: 'loading' };
  return { place, language, retry, ...state };
}
