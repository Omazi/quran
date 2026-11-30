/**
 * The listening screens (docs/specs/listening.md): finding a passage, and the parts of following a
 * recitation that the reader uses (the engine, the bar of voix.png),
 * with the phone's speech engine (D42), or the simulated one in development and test builds.
 */
export { ListeningScreen, type ListeningScreenProps } from './listening-screen';
export {
  createFollowEngine,
  createListeningEngine,
  createRecitalEngine,
  SEARCH_LISTEN_LIMIT_MS,
} from './speech-engine-door';
export { parseFollowParams, type FollowParams } from './follow/follow-params';
export { useListeningNavigation, readerHref } from './use-listening-navigation';
export {
  loadQuranHeldTexts,
  loadQuranPage,
  loadQuranVerseIndex,
  loadQuranVerseText,
} from './verse-index-source';
export { checkHeardWords, type HeldTexts } from './held-check';
export {
  forgetOpenedInApp,
  inAppMarkAge,
  markOpenedInApp,
  wasOpenedInApp,
  type MicrophoneRoute,
} from './in-app-open';
export { useOpenRecognition } from './use-open-recognition';
export { usePreloadVoiceModel } from './use-preload-voice-model';
export {
  parseTopicParam,
  parseVerseParams,
  readingPlaceHref,
  topicHref,
  useUnderstandNavigation,
  type UnderstandNavigation,
} from './understand/understand-navigation';
export { TopicScreen, type TopicScreenProps } from './understand/topic-screen';
export { useTopicModel, type TopicModel } from './understand/use-topic-model';
