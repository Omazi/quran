import { quranStructure } from '@/data/quran';
import { getDisplayedLanguage } from '@/i18n';

/** The name of a surah in the language of the interface (as the reader names it). */
export function surahName(surah: number): string {
  const info = quranStructure.surah(surah);
  return getDisplayedLanguage() === 'ar' ? info.nameArabic : info.nameTransliterated;
}
