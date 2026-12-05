import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { quranStructure } from '@/data/quran';
import { UNDERSTANDING_ENTRIES } from '@/data/understanding';
import { noteNative } from '@/features/diagnostics';
import { useDiscovery } from '@/features/discoveries';
import {
  createListeningEngine,
  inAppMarkAge,
  ListeningScreen,
  loadQuranVerseIndex,
  loadQuranVerseText,
  SEARCH_LISTEN_LIMIT_MS,
  useListeningNavigation,
  useUnderstandNavigation,
  wasOpenedInApp,
} from '@/features/listening';
import { DeepPending } from '@/features/listening/views/deep-pending';

/**
 * The listening screen: the reader's microphone leads here. It listens with the phone's speech
 * engine (D42). In development and test builds, `/listening?scenario=several` plays a scenario of
 * the simulated engine instead; where the phone has no engine, a published build sends the
 * address home. Opened by a link instead of the app's button, it waits for the start button. A
 * passage found opens the reader at its verse (D89). The first time it opens, by the button or a
 * link, it says what it does and waits for the start button too (D114): the screen waits for the
 * device to say whether that was done, so the microphone is never opened by mistake.
 */
export default function ListeningRoute() {
  const intro = useDiscovery('recognition-intro');
  if (intro.status === 'unknown') return <DeepPending />;
  return <OpenedListening isFirstOpening={intro.status === 'new'} markSeen={intro.markSeen} />;
}

function OpenedListening({
  isFirstOpening: firstOpening,
  markSeen,
}: {
  isFirstOpening: boolean;
  markSeen: () => void;
}) {
  const { scenario } = useLocalSearchParams<{ scenario?: string }>();
  const [engine] = useState(() => createListeningEngine(scenario));
  const navigation = useListeningNavigation();
  const understand = useUnderstandNavigation();
  // Told once, when the screen opens: the discovery is then spent, whatever the person does next.
  const [isFirstOpening] = useState(firstOpening);
  // A link (cold start or warm) must not open the microphone: only the app's own button does. Nor
  // the first opening, which waits for the start button to say what it does (D114).
  const [opened] = useState(() => ({
    autoStart: wasOpenedInApp('listening') && !firstOpening,
    markAge: inAppMarkAge('listening'),
  }));
  const { autoStart } = opened;
  useEffect(() => {
    if (isFirstOpening && engine !== null) markSeen();
  }, [isFirstOpening, engine, markSeen]);
  // The journal says how the screen was opened (D87): a start button shown after an in-app tap
  // means the screen came up too late for the mark.
  useEffect(() => {
    const mark =
      opened.markAge === null ? 'no in-app mark' : `in-app mark ${opened.markAge} ms ago`;
    const how = opened.autoStart ? 'auto start' : isFirstOpening ? 'first opening' : 'start button';
    noteNative(`listen: screen (${how}, ${mark})`);
    noteNative(`listen: engine ${engine === null ? 'none' : 'ready'}`);
  }, [opened, engine, isFirstOpening]);
  if (engine === null) return <Redirect href="/" />;
  return (
    <ListeningScreen
      engine={engine}
      autoStart={autoStart}
      isFirstOpening={isFirstOpening}
      loadVerseIndex={loadQuranVerseIndex}
      structure={quranStructure}
      loadVerseText={loadQuranVerseText}
      onClose={navigation.close}
      onOpenPage={navigation.openPage}
      understandingEntries={UNDERSTANDING_ENTRIES}
      onReadFrom={understand.readFrom}
      listenLimitMs={SEARCH_LISTEN_LIMIT_MS}
      onOpenSettings={navigation.openSettings}
      note={noteNative}
    />
  );
}
