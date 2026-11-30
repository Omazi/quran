import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { quranStructure } from '@/data/quran';
import { UNDERSTANDING_ENTRIES } from '@/data/understanding';
import { noteNative } from '@/features/diagnostics';
import {
  createListeningEngine,
  inAppMarkAge,
  ListeningScreen,
  loadQuranVerseIndex,
  loadQuranVerseText,
  useListeningNavigation,
  useUnderstandNavigation,
  wasOpenedInApp,
} from '@/features/listening';

/**
 * The listening screen: the reader's microphone leads here. It listens with the phone's speech
 * engine (D42). In development and test builds, `/listening?scenario=several` plays a scenario of
 * the simulated engine instead; where the phone has no engine, a published build sends the
 * address home. Opened by a link instead of the app's button, it waits for the start button. A
 * passage found leads on to "Comprendre ce passage" (D56).
 */
export default function ListeningRoute() {
  const { scenario } = useLocalSearchParams<{ scenario?: string }>();
  const [engine] = useState(() => createListeningEngine(scenario));
  const navigation = useListeningNavigation();
  const understand = useUnderstandNavigation();
  // A link (cold start or warm) must not open the microphone: only the app's own button does.
  const [opened] = useState(() => ({
    autoStart: wasOpenedInApp('listening'),
    markAge: inAppMarkAge('listening'),
  }));
  const { autoStart } = opened;
  // The journal says how the screen was opened (D87): a start button shown after an in-app tap
  // means the screen came up too late for the mark.
  useEffect(() => {
    const mark =
      opened.markAge === null ? 'no in-app mark' : `in-app mark ${opened.markAge} ms ago`;
    noteNative(`listen: screen (${opened.autoStart ? 'auto start' : 'start button'}, ${mark})`);
    noteNative(`listen: engine ${engine === null ? 'none' : 'ready'}`);
  }, [opened, engine]);
  if (engine === null) return <Redirect href="/" />;
  return (
    <ListeningScreen
      engine={engine}
      autoStart={autoStart}
      loadVerseIndex={loadQuranVerseIndex}
      structure={quranStructure}
      loadVerseText={loadQuranVerseText}
      onClose={navigation.close}
      onOpenPage={navigation.openPage}
      understandingEntries={UNDERSTANDING_ENTRIES}
      onReadFrom={understand.readFrom}
      onOpenTopic={understand.openTopic}
      onOpenSources={understand.openSources}
      onOpenSettings={navigation.openSettings}
      note={noteNative}
    />
  );
}
