import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { commentaryRepository, type AvailableEdition } from '@/data/understanding';
import type { VerseRef } from '@/domain/quran';
import { canOpenVerseSheet, verseSheetParts } from '@/domain/understanding';

import { isVerseSheetFlagOn } from './verse-sheet-flag';
import { contentLanguageOf } from './verse-sheet-model';

/** The address of the sheet of a verse: `/verse?surah=18&verse=10`. */
export function verseSheetHref(verse: VerseRef): string {
  return `/verse?surah=${verse.surah}&verse=${verse.verse}`;
}

/** Whether the sheet can open in this interface language (flag on, and a text to show). */
export function canOfferVerseSheet(
  isFlagOn: boolean,
  language: string,
  editions: readonly AvailableEdition[],
): boolean {
  return canOpenVerseSheet(isFlagOn, verseSheetParts(contentLanguageOf(language), editions));
}

/**
 * The way into the sheet of a verse, for the reader: a function that opens it, or null while the
 * sheet has nothing to show in this language or its flag is off (D99). With null the reader stays
 * exactly as before: no gold number to touch, no long press.
 */
export function useVerseSheetEntry(): ((verse: VerseRef) => void) | null {
  const router = useRouter();
  const { i18n } = useTranslation();
  const isOffered = canOfferVerseSheet(
    isVerseSheetFlagOn(),
    i18n.language,
    commentaryRepository.editions,
  );
  const open = useCallback((verse: VerseRef) => router.push(verseSheetHref(verse)), [router]);
  return isOffered ? open : null;
}
