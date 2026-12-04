import { useCallback, useEffect, useMemo, useState } from 'react';

import { quranRepository, quranStructure } from '@/data/quran';
import { getCurrentKhatm, getReadPages } from '@/domain/khatm';
import { HIZB_COUNT, type DivisionStart, type QuranRepository } from '@/domain/quran';
import { useAppStore } from '@/store';
import type { QuranTextRun } from '@/ui';

import {
  buildJuzEntries,
  buildSurahEntries,
  filterSurahs,
  openingWords,
  pageOpeningLine,
  parseGoToPage,
  type JuzEntry,
  type SurahEntry,
} from './contents-model';
import { READER_CONFIG } from './config';
import { hizbQuartersRead, resumeMarker } from './division-label';
import { pageSurah } from './page-surah';
import { useResumeState } from './use-resume-page';

/** The three lists the segmented choice switches between (refonte 6.1). */
export type ContentsView = 'surahs' | 'juz' | 'bookmarks';

export interface ContentsModel {
  /**
   * The page to resume, the surah it is named after (`pageSurah`), and the last marker of the
   * mushaf's margin passed at its top (« ¼ du hizb 25 », D95).
   */
  readonly resume: {
    readonly page: number;
    readonly surah: number;
    readonly marker: DivisionStart;
    /** False until a page is read or opened: the button then says « Commencer page 1 ». */
    readonly hasStarted: boolean;
  };
  /**
   * The first line of the page to resume as the mushaf prints it, words and verse marks, once
   * loaded; null until then or if the page cannot be read (the card then shows no line).
   */
  readonly resumeLine: readonly QuranTextRun[] | null;
  /** How many quarters of each hizb the current khatma holds (0..4), by hizb number. */
  readonly hizbQuarters: Readonly<Record<number, number>>;
  readonly view: ContentsView;
  /** What is typed in the search field: a surah's name or number, or a page's number. */
  readonly query: string;
  /**
   * The page the search text names, with its surah and juz, or null while it names none (not a
   * number from 1 to 604). It heads the results.
   */
  readonly goTo: PagePlace | null;
  /** The bookmarked pages, in the order of the mushaf, with the surah and juz that name them. */
  readonly bookmarks: readonly PagePlace[];
  /** The surahs the search keeps, in order: all 114 for an empty search. */
  readonly surahs: readonly SurahEntry[];
  readonly juz: readonly JuzEntry[];
  /** The opening words of each juz, by juz number, once loaded: the header shows them then. */
  readonly juzOpenings: Readonly<Record<number, string>>;
}

/** A page with what names it: the surah it is named after (`pageSurah`) and its juz. */
export interface PagePlace {
  readonly page: number;
  readonly surah: number;
  readonly juz: number;
}

function placeOf(page: number): PagePlace {
  return { page, surah: pageSurah(quranStructure, page), juz: quranStructure.juzOfPage(page) };
}

export interface ContentsActions {
  readonly openPage: (page: number) => void;
  readonly setView: (view: ContentsView) => void;
  readonly setQuery: (query: string) => void;
}

// Computed once: the structure never changes while the app runs.
let surahEntries: readonly SurahEntry[] | undefined;
let juzEntries: readonly JuzEntry[] | undefined;

/**
 * The model of the table of contents. The page to resume follows the reader: the last page
 * opened there, otherwise the first unread page of the khatma (`resolveResumePage`).
 */
export function useContentsModel(
  openPage: (page: number) => void,
  repository: QuranRepository = quranRepository,
): {
  model: ContentsModel;
  actions: ContentsActions;
} {
  const { page: resumePage, hasStarted } = useResumeState();
  const resumeLine = useOpeningLine(repository, resumePage);
  const hizbQuarters = useHizbQuarters();
  const [view, setShownView] = useState<ContentsView>('surahs');
  const [query, setQuery] = useState('');
  surahEntries ??= buildSurahEntries(quranStructure);
  juzEntries ??= buildJuzEntries(quranStructure);
  const allSurahs = surahEntries;
  const surahs = useMemo(() => filterSurahs(allSurahs, query), [allSurahs, query]);
  const open = useCallback((page: number) => openPage(page), [openPage]);
  const setView = useCallback((next: ContentsView) => setShownView(next), []);
  const goToPage = parseGoToPage(query);
  const juzOpenings = useJuzOpenings(repository);
  const bookmarkedPages = useAppStore((state) => state.settings.bookmarks);
  const bookmarks = useMemo(() => bookmarkedPages.map(placeOf), [bookmarkedPages]);
  return {
    model: {
      resume: {
        page: resumePage,
        surah: pageSurah(quranStructure, resumePage),
        marker: resumeMarker(quranStructure, resumePage),
        hasStarted,
      },
      resumeLine,
      hizbQuarters,
      view,
      query,
      goTo: goToPage === null ? null : placeOf(goToPage),
      bookmarks,
      surahs,
      juz: juzEntries,
      juzOpenings,
    },
    actions: { openPage: open, setView, setQuery },
  };
}

/**
 * The quarters of each hizb the current khatma holds: the state of each row of the juz list (read
 * and ticked, in progress with its fraction, or not begun).
 */
function useHizbQuarters(): Readonly<Record<number, number>> {
  const journal = useAppStore((state) => state.journal);
  return useMemo(() => {
    const readPages = getReadPages(journal, getCurrentKhatm(journal));
    const quarters: Record<number, number> = {};
    for (let hizb = 1; hizb <= HIZB_COUNT; hizb += 1) {
      quarters[hizb] = hizbQuartersRead(quranStructure, readPages, hizb);
    }
    return quarters;
  }, [journal]);
}

/**
 * The first line of a page, read from the printed layout once the page is loaded. A page that
 * cannot be read leaves the card without its line rather than with another one.
 */
function useOpeningLine(repository: QuranRepository, page: number): readonly QuranTextRun[] | null {
  const [line, setLine] = useState<{ page: number; runs: readonly QuranTextRun[] } | null>(null);
  useEffect(() => {
    let isCurrent = true;
    repository.getPage(page).then(
      (printed) => {
        if (isCurrent) setLine({ page, runs: pageOpeningLine(printed) });
      },
      (error: unknown) => console.error(`The first line of page ${page} cannot be read.`, error),
    );
    return () => {
      isCurrent = false;
    };
  }, [repository, page]);
  return line !== null && line.page === page ? line.runs : null;
}

/**
 * The opening words of the 30 juz, read from the verse each starts with. They load once, after the
 * first draw; until then the headers show the juz number alone. A verse that cannot be read leaves
 * its header without words rather than with others.
 */
function useJuzOpenings(repository: QuranRepository): Readonly<Record<number, string>> {
  const [openings, setOpenings] = useState<Readonly<Record<number, string>>>({});
  useEffect(() => {
    let isCurrent = true;
    const entries = juzEntries ?? [];
    Promise.all(
      entries.map(async ({ juz, hizbs }) => {
        const start = hizbs[0]?.start;
        if (start === undefined) return null;
        const verse = await repository.getVerse(`${start.surah}:${start.verse}`);
        return [juz, openingWords(verse.text, READER_CONFIG.juzOpeningWords)] as const;
      }),
    ).then(
      (loaded) => {
        if (!isCurrent) return;
        const next: Record<number, string> = {};
        for (const entry of loaded) if (entry !== null) next[entry[0]] = entry[1];
        setOpenings(next);
      },
      (error: unknown) => console.error('The opening words of the juz cannot be read.', error),
    );
    return () => {
      isCurrent = false;
    };
  }, [repository]);
  return openings;
}
