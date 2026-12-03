import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { commentaryRepository } from '@/data/understanding';
import type { VerseRef } from '@/domain/quran';
import { loadQuranVerseText, parseVerseParams } from '@/features/listening';
import {
  canOfferVerseSheet,
  isVerseSheetFlagOn,
  useVerseSheet,
  verseSheetPreview,
  VerseSheetScreen,
  type VerseSheetSources,
} from '@/features/verse-sheet';

/** The commentaries of the app (bundled, or downloaded a surah at a time), and the verse as the Quran data layer stores it. */
const BUNDLED_SOURCES: VerseSheetSources = {
  editions: commentaryRepository.editions,
  textOf: (editionId, verse) => commentaryRepository.textOf(editionId, verse),
  verseText: loadQuranVerseText,
  needsDownload: (editionId, verse) => commentaryRepository.needsDownload(editionId, verse),
};

/**
 * « Comprendre », the sheet of a verse (D99): `/verse?surah=18&verse=10`, opened from the reader.
 * While the sheet is not offered (flag off, or no text in the language) any address goes home;
 * `&preview=sample` shows the example texts where the preview exists (development and test
 * builds), for the photographs. It only composes: the hook builds the model, the screen shows it.
 */
export default function VerseSheetRoute() {
  const params = useLocalSearchParams<{ surah?: string; verse?: string; preview?: string }>();
  const { i18n } = useTranslation();
  const verse = parseVerseParams(params.surah, params.verse);
  const preview = params.preview === 'sample' ? verseSheetPreview : null;
  const isOffered = canOfferVerseSheet(
    isVerseSheetFlagOn(),
    i18n.language,
    commentaryRepository.editions,
  );
  if (verse === null || (!isOffered && preview === null)) return <Redirect href="/" />;
  return (
    <OpenSheet
      key={`${verse.surah}:${verse.verse}`}
      verse={verse}
      sources={preview === null ? BUNDLED_SOURCES : null}
    />
  );
}

function OpenSheet({ verse, sources }: { verse: VerseRef; sources: VerseSheetSources | null }) {
  const router = useRouter();
  const chosen = useMemo(
    () =>
      sources ?? verseSheetPreview?.sampleVerseSheetSources(loadQuranVerseText) ?? BUNDLED_SOURCES,
    [sources],
  );
  const model = useVerseSheet(verse, chosen);
  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);
  return <VerseSheetScreen model={model} onClose={close} />;
}
