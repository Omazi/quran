import { useEffect, useState } from 'react';

import { quranRepository } from '@/data/quran';
import type { SurahText } from '@/domain/memorize';
import { SURAH_COUNT, splitVerseWords } from '@/domain/quran';
import { BASMALA_VERSE, opensWithBasmalaLine } from '@/features/reader';

import { MEMORIZE_SCREEN_CONFIG } from './config';

export interface SurahTexts {
  /** The Uthmani verses: what is shown and what the words are matched on. */
  readonly uthmani: SurahText;
  /** The basmala line set above the first verse, as the reader shows it; null in 1 and 9. */
  readonly basmala: string | null;
  /** The same surah in the imla'i script: the words as a speech engine writes them (simulation). */
  readonly heardWords: readonly string[];
  /** The same, verse by verse. */
  readonly heardVerses: readonly (readonly string[])[];
  /** Words of the next surah's first verses, for distractors when the surah has too few. */
  readonly elsewhere: readonly string[];
}

/** The texts of a surah from the app's data; null while they load or if the surah does not exist. */
export function useSurahTexts(surah: number): SurahTexts | null {
  const [loaded, setLoaded] = useState<{ surah: number; texts: SurahTexts } | null>(null);
  useEffect(() => {
    let isCurrent = true;
    void (async () => {
      try {
        const next = surah < SURAH_COUNT ? surah + 1 : surah - 1;
        const [uthmani, imlaei, neighbour, basmala] = await Promise.all([
          quranRepository.getSurahVerses(surah, 'uthmani'),
          quranRepository.getSurahVerses(surah, 'imlaei'),
          quranRepository.getSurahVerses(next, 'uthmani'),
          opensWithBasmalaLine(surah)
            ? quranRepository.getVerse(`${BASMALA_VERSE.surah}:${BASMALA_VERSE.verse}`)
            : null,
        ]);
        if (!isCurrent) return;
        setLoaded({
          surah,
          texts: {
            uthmani: { surah, verses: uthmani.map((verse) => verse.text) },
            basmala: basmala === null ? null : basmala.text,
            heardWords: imlaei.flatMap((verse) => splitVerseWords(verse.text)),
            heardVerses: imlaei.map((verse) => splitVerseWords(verse.text)),
            elsewhere: neighbour
              .slice(0, MEMORIZE_SCREEN_CONFIG.elsewhereVerses)
              .flatMap((verse) => splitVerseWords(verse.text)),
          },
        });
      } catch {
        // The bundled data could not be read: the screen stays on its blank page.
      }
    })();
    return () => {
      isCurrent = false;
    };
  }, [surah]);
  return loaded?.surah === surah ? loaded.texts : null;
}
