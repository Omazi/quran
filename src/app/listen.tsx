import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';

import { quranStructure } from '@/data/quran';
import { parseVerseKey, type VerseRef } from '@/domain/quran';
import {
  ListenSheetScreen,
  isListenView,
  isRecitationsEnabled,
  listeningPreview,
} from '@/features/recitations';

/**
 * « Écouter », the listening sheet (D103): `/listen?view=reciters|player|repeat|downloads`, opened
 * from the reader; `&from=12:80` is where the voice starts once a reciter is chosen. While the flag
 * `recitations` is closed any address goes home; `&preview=play` (and the other states of
 * `listeningPreview`) shows a session made of fakes in development and preview builds, for the
 * photographs. It only composes.
 */
export default function ListenRoute() {
  const router = useRouter();
  const { view, from, preview } = useLocalSearchParams<{
    view?: string;
    from?: string;
    preview?: string;
  }>();
  const previewState =
    listeningPreview !== null && listeningPreview.isPreviewState(preview) ? preview : null;
  if (previewState !== null) listeningPreview?.installListeningPreview(previewState);
  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);
  if (!isRecitationsEnabled() && previewState === null) return <Redirect href="/" />;
  return (
    <ListenSheetScreen
      initialView={isListenView(view) ? view : 'player'}
      from={verseOf(from)}
      onClose={close}
    />
  );
}

/** The verse named by `from=12:80`, or null. */
function verseOf(key: string | undefined): VerseRef | null {
  if (key === undefined) return null;
  try {
    const verse = parseVerseKey(key);
    quranStructure.assertVerse(verse);
    return verse;
  } catch {
    return null;
  }
}
