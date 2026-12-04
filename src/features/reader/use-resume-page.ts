import { useMemo } from 'react';

import { quranStructure } from '@/data/quran';
import { useAppStore } from '@/store';

import { hasStartedReading, resolveResumePage } from './resume-page';

/**
 * The page to resume, kept up to date (spec 1): the Quran tab shows it, and « Reprendre page N »
 * on the home screen opens the reader there (spec 4).
 */
export function useResumePage(): number {
  return useResumeState().page;
}

/** The page to resume, and whether the person has read anything yet (« Commencer page 1 »). */
export interface ResumeState {
  readonly page: number;
  readonly hasStarted: boolean;
}

/**
 * What the reading button of a screen needs: where it opens, and whether it says « Reprendre » or
 * « Commencer » (owner's decision of 4 December 2026, D110).
 */
export function useResumeState(): ResumeState {
  const journal = useAppStore((state) => state.journal);
  const lastOpenedPage = useAppStore((state) => state.settings.lastOpenedPage);
  return useMemo(
    () => ({
      page: resolveResumePage({
        lastOpenedPage,
        journal,
        hizbPageRanges: quranStructure.hizbPageRanges(),
      }),
      hasStarted: hasStartedReading({ lastOpenedPage, journal }),
    }),
    [journal, lastOpenedPage],
  );
}
