import { Redirect, useLocalSearchParams } from 'expo-router';

import { quranStructure } from '@/data/quran';
import { UNDERSTANDING_ENTRIES } from '@/data/understanding';
import type { VerseRef } from '@/domain/quran';
import type { UnderstandingTopic } from '@/domain/understanding';
import {
  loadQuranVerseText,
  parseTopicParam,
  parseVerseParams,
  TopicScreen,
  useTopicModel,
  useUnderstandNavigation,
  type UnderstandNavigation,
} from '@/features/listening';

/**
 * A page of "Comprendre ce passage" (D56): `/understand/revelation?surah=18&verse=10` (why it came
 * down) or `/understand/story?surah=18&verse=10` (the story of the passage), opened from the
 * passage found. Any other address goes home. It only composes: the hook builds the model from
 * the domain's rules and the reviewed entries (none yet), the screen shows it.
 */
export default function UnderstandRoute() {
  const params = useLocalSearchParams<{ topic: string; surah?: string; verse?: string }>();
  const navigation = useUnderstandNavigation();
  const topic = parseTopicParam(params.topic);
  const verse = parseVerseParams(params.surah, params.verse);
  if (topic === null || verse === null) return <Redirect href="/" />;
  return (
    <OpenTopic
      key={`${topic}:${verse.surah}:${verse.verse}`}
      topic={topic}
      verse={verse}
      navigation={navigation}
    />
  );
}

function OpenTopic({
  topic,
  verse,
  navigation,
}: {
  topic: UnderstandingTopic;
  verse: VerseRef;
  navigation: UnderstandNavigation;
}) {
  const model = useTopicModel(topic, verse, UNDERSTANDING_ENTRIES, quranStructure);
  return (
    <TopicScreen
      model={model}
      loadVerseText={loadQuranVerseText}
      onReadFrom={navigation.readFrom}
      onBack={navigation.back}
    />
  );
}
