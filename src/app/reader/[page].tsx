import { Redirect, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';

import { quranStructure } from '@/data/quran';
import { parseVerseKey, type VerseRef } from '@/domain/quran';
import { PASSAGE_VIA, PassageEntrance } from '@/features/home';
import { createFollowEngine, wasOpenedInApp } from '@/features/listening';
import { useMemorialReading } from '@/features/memorial';
import {
  ReaderNotFound,
  ReaderScreen,
  parseLandingParam,
  parsePageParam,
  useReader,
  useReaderNavigation,
  useRecitationFollow,
  useScriptFont,
  useScriptTexts,
  type ReaderNavigation,
} from '@/features/reader';
import {
  isRecitationsEnabled,
  isSessionActive,
  listeningPreview,
  useReaderRecitation,
  useRecitationSnapshot,
} from '@/features/recitations';
import { useVerseSheetEntry } from '@/features/verse-sheet';
import { useAppStore } from '@/store';
import { useBackdropGradient } from '@/ui';

/** The reader draws its own bar, the one of the validated mockup (deviation 82). */
const READER_SCREEN_OPTIONS = { headerShown: false } as const;

/**
 * The reader, `/reader/1` to `/reader/604`: the continuous scroll of the Quran, opened at that
 * page (D41). Any other address says the page was not found. `?follow=1&from=18:10` opens it
 * following a recitation from that verse (where `/voice-follow` leads); `&scenario=…` plays the
 * simulated recitation in development and test builds. `?verse=18:10` opens the page with that
 * verse at the reading line ("Lire depuis le verset 10", D56).
 * `?memorial=<id>` dedicates the reading to the person of that khatma (D59). It only composes:
 * the hooks build the model, load the texts and follow the voice; the screen shows it.
 */
export default function ReaderRoute() {
  const { page, follow, from, scenario, via, verse, memorial, listen } = useLocalSearchParams<{
    page: string;
    follow?: string;
    from?: string;
    scenario?: string;
    via?: string;
    verse?: string;
    memorial?: string;
    listen?: string;
  }>();
  const navigation = useReaderNavigation();
  const hasFinishedIntroduction = useAppStore((state) => state.settings.onboardingCompleted);
  const initialPage = parsePageParam(page);

  // A link that opens the reader must not skip the introduction.
  if (!hasFinishedIntroduction) return <Redirect href="/onboarding" />;
  if (initialPage === null) return <ReaderNotFound openContents={navigation.openContents} />;
  return (
    <OpenReader
      key={initialPage}
      initialPage={initialPage}
      navigation={navigation}
      followFrom={
        follow === '1' ? (verseOf(from) ?? quranStructure.firstVerseOfPage(initialPage)) : null
      }
      scenario={scenario}
      isAfterPassage={via === PASSAGE_VIA}
      landingVerse={parseLandingParam(verse, initialPage)}
      memorialId={memorial}
      listenPreview={listen}
    />
  );
}

/** The verse named by `from=18:10`, or undefined. */
function verseOf(key: string | undefined): VerseRef | undefined {
  if (key === undefined) return undefined;
  try {
    return parseVerseKey(key);
  } catch {
    return undefined;
  }
}

function OpenReader({
  initialPage,
  navigation,
  followFrom,
  scenario,
  isAfterPassage,
  landingVerse,
  memorialId,
  listenPreview,
}: {
  /** Development and preview builds: a state of « Écouter » made of fakes (`?listen=play`). */
  listenPreview: string | undefined;
  /** Opened from a khatma read for someone (`?memorial=<id>`, D59): a dedicated reading. */
  memorialId: string | undefined;
  initialPage: number;
  /** Opened by "Lire depuis le verset 10" (D56): the verse to bring to the reading line. */
  landingVerse: VerseRef | null;
  /** Opened by "Lire et arroser": the page has risen from the button, the text rises now. */
  isAfterPassage: boolean;
  navigation: ReaderNavigation;
  /** Opened in follow mode: the recitation starts from this verse. */
  followFrom: VerseRef | null;
  /** Development and test builds: the simulated recitation to follow (speech-engine-door). */
  scenario: string | undefined;
}) {
  const dedicated = useMemorialReading(memorialId);
  // « Écouter » (D103): open with its flag, or for a photograph in a preview build.
  const previewState =
    listeningPreview !== null && listeningPreview.isPreviewState(listenPreview)
      ? listenPreview
      : null;
  if (previewState !== null) listeningPreview?.installListeningPreview(previewState);
  const isListeningOffered = isRecitationsEnabled() || previewState !== null;
  const listening = useRecitationSnapshot();
  const { model, actions } = useReader(initialPage, {
    onPageCounted: dedicated.onPageCounted,
    // Listening counts no page and moves no water (D82).
    isReadingTimeHeld: isListeningOffered && isSessionActive(listening.session),
  });
  const pageStops = useBackdropGradient('readerPage');
  const paper = pageStops[pageStops.length - 1]?.[1] ?? 'transparent';
  const fontStatus = useScriptFont(model.script);
  const texts = useScriptTexts(model.script);
  const uthmani = useScriptTexts('uthmani');
  const [isTrusted] = useState(() => wasOpenedInApp('reader-follow'));
  const createEngine = useCallback(() => createFollowEngine(scenario), [scenario]);
  const followFromKey = followFrom === null ? null : `${followFrom.surah}:${followFrom.verse}`;
  // The verse named by the address: a new object for the same verse must not start again.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const autoStartFrom = useMemo(() => followFrom, [followFromKey]);
  // « Comprendre » (D99): null while the sheet is not offered, and the page is as before.
  const openVerse = useVerseSheetEntry();
  const follow = useRecitationFollow({
    createEngine,
    uthmaniTextOf: uthmani.status === 'ready' ? uthmani.textOf : null,
    onPagesFollowed: actions.countPagesReadAloud,
    // A link cannot open the microphone: only a follow started inside the app does.
    autoStartFrom: isTrusted ? autoStartFrom : null,
  });
  const recitation = useReaderRecitation({
    page: model.page,
    surah: model.surah,
    script: model.script,
    uthmaniTextOf: uthmani.status === 'ready' ? uthmani.textOf : null,
    onBeforeListen: follow.stop,
  });
  return (
    <>
      <Stack.Screen options={READER_SCREEN_OPTIONS} />
      <PassageEntrance isActive={isAfterPassage} background={paper}>
        <ReaderScreen
          model={model}
          actions={actions}
          fontStatus={fontStatus}
          texts={texts}
          openContents={navigation.openContents}
          close={navigation.close}
          follow={follow}
          landingVerse={landingVerse}
          uthmaniTextOf={uthmani.status === 'ready' ? uthmani.textOf : null}
          dedication={dedicated.dedication}
          onOpenVerse={openVerse}
          recitation={isListeningOffered ? recitation : null}
        />
      </PassageEntrance>
    </>
  );
}
