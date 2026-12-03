import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo } from 'react';

import { quranStructure } from '@/data/quran';
import { splitVerseWords, type VerseRef } from '@/domain/quran';
import { followStartVerse, type TrackWord, type VerseLook } from '@/features/reader/follow-model';
import type { ReaderScript } from '@/store';

import { listeningLight, listeningLook, listeningTarget } from './listening-light';
import { isSessionActive, type RecitationSnapshot } from './recitation-controller';
import { listenHref } from './listen-href';
import { recitationController, useRecitationSnapshot } from './shared-controller';

/** What the reader needs of a reciter heard (D103). */
export interface ReaderRecitation {
  readonly snapshot: RecitationSnapshot;
  /** A recording is held (heard, paused, waited for): the listening bar takes the bar's place. */
  readonly isListening: boolean;
  /** How each verse looks while a reciter is heard; null when nothing is heard. */
  readonly lookOfVerse: ((ref: VerseRef, wordCount: number) => VerseLook | null) | null;
  /** The word the reader keeps at its reading line. */
  readonly target: TrackWord | null;
  /** « Écouter »: the reciters the first time, then the voice from the page shown. */
  readonly listen: () => void;
  readonly openPlayer: () => void;
  readonly openRepeat: () => void;
  readonly openDownloads: () => void;
  readonly togglePlay: () => void;
  readonly previous: () => void;
  readonly next: () => void;
  readonly stop: () => void;
}

export interface ReaderRecitationInput {
  readonly page: number;
  readonly surah: number;
  readonly script: ReaderScript;
  /** The Uthmani text, which the timings count words in; null while it loads. */
  readonly uthmaniTextOf: ((ref: VerseRef) => string) | null;
  /** Called before the voice starts: the microphone's following stops (D64). */
  readonly onBeforeListen?: () => void;
}

/**
 * The reader's side of listening to a reciter: the light of the voice, the place kept on screen,
 * the gestures of the bar. Leaving the reader stops the voice: the bar that controls it lives
 * there (the lock screen keeps it while the reader stays open).
 */
export function useReaderRecitation({
  page,
  surah,
  script,
  uthmaniTextOf,
  onBeforeListen,
}: ReaderRecitationInput): ReaderRecitation {
  const router = useRouter();
  const controller = recitationController();
  const snapshot = useRecitationSnapshot();
  useEffect(() => () => controller.stop(), [controller]);

  const light = listeningLight(snapshot.session, snapshot.timings);
  // The list of pages draws again only when the word lit changes, not at each report (100 ms).
  const lightKey =
    light === null
      ? null
      : `${light.verse.surah}:${light.verse.verse}:${light.words?.first ?? 0}-${light.words?.last ?? 0}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stableLight = useMemo(() => light, [lightKey]);
  const lookOfVerse = useMemo(() => {
    if (stableLight === null) return null;
    return (ref: VerseRef, wordCount: number) => {
      const uthmaniCount =
        uthmaniTextOf === null ? wordCount : splitVerseWords(uthmaniTextOf(ref)).length;
      return listeningLook(stableLight, ref, wordCount, uthmaniCount, script);
    };
  }, [script, stableLight, uthmaniTextOf]);
  const target = useMemo(
    () => listeningTarget(stableLight, (ref) => quranStructure.pageOfVerse(ref)),
    [stableLight],
  );

  const listen = useCallback(() => {
    const start = followStartVerse(page, surah);
    if (controller.getSnapshot().preferences.reciterId === null) {
      router.push(listenHref({ view: 'reciters', from: start }));
      return;
    }
    onBeforeListen?.();
    controller.listenFrom(start);
  }, [controller, onBeforeListen, page, router, surah]);

  return {
    snapshot,
    isListening: isSessionActive(snapshot.session) && snapshot.session.phase !== 'unavailable',
    lookOfVerse,
    target,
    listen,
    openPlayer: useCallback(() => router.push(listenHref({ view: 'player' })), [router]),
    openRepeat: useCallback(() => router.push(listenHref({ view: 'repeat' })), [router]),
    openDownloads: useCallback(() => router.push(listenHref({ view: 'downloads' })), [router]),
    togglePlay: useCallback(() => controller.togglePlay(), [controller]),
    previous: useCallback(() => controller.previous(), [controller]),
    next: useCallback(() => controller.next(), [controller]),
    stop: useCallback(() => controller.stop(), [controller]),
  };
}
