import { useEffect, useState } from 'react';

import { quranRepository } from '@/data/quran';
import type { QuranRepository } from '@/domain/quran';

import { quoteText, type QuranQuote } from './quotes';

export type QuoteTexts =
  | { readonly status: 'loading' }
  | { readonly status: 'error' }
  | { readonly status: 'ready'; readonly textOf: (quote: QuranQuote) => string };

/**
 * The Arabic of some quotes, read from the app's Quran data (the Uthmani text, D3): never typed in
 * a screen. Data that cannot be read gives the error state, never part of a verse.
 */
export function useQuoteTexts(
  quotes: readonly QuranQuote[],
  repository: QuranRepository = quranRepository,
): QuoteTexts {
  const [state, setState] = useState<QuoteTexts>({ status: 'loading' });
  const key = quotes.map((quote) => quote.id).join(',');
  useEffect(() => {
    let isCurrent = true;
    const surahs = [...new Set(quotes.map((quote) => quote.surah))];
    Promise.all(surahs.map((surah) => repository.getSurahVerses(surah, 'uthmani')))
      .then((loaded) => {
        const bySurah = new Map(surahs.map((surah, index) => [surah, loaded[index] ?? []]));
        return new Map(
          quotes.map((quote) => {
            const verse = bySurah.get(quote.surah)?.[quote.verse - 1];
            if (verse === undefined) throw new RangeError(`No verse ${quote.surah}:${quote.verse}`);
            return [quote.id, quoteText(quote, verse.text)] as const;
          }),
        );
      })
      .then(
        (texts) => {
          if (isCurrent)
            setState({ status: 'ready', textOf: (quote) => texts.get(quote.id) ?? '' });
        },
        (error: unknown) => {
          console.error('The verses of the memorial screens cannot be shown.', error);
          if (isCurrent) setState({ status: 'error' });
        },
      );
    return () => {
      isCurrent = false;
    };
    // The quotes are named by their ids: a new array of the same quotes must not load again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, repository]);
  return state;
}
