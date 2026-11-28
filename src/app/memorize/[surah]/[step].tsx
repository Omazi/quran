import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { quranStructure } from '@/data/quran';
import { openSteps, stepScoresOf } from '@/domain/memorize';
import { createRecitalEngine } from '@/features/listening';
import {
  ReadStep,
  RecitalScreen,
  RoundScreen,
  parseStepParam,
  parseSurahParam,
  useMemorizeProgress,
  useSurahTexts,
} from '@/features/memorize';
import { Screen } from '@/ui';

/**
 * `/memorize/1/gaps`: one step of a surah's path. A step not open yet, or an unknown address,
 * leads back to the path. `?scenario=recital` (or `recital-slip`) plays the simulated voice in
 * development and test builds. It only composes.
 */
export default function MemorizeStepRoute() {
  const router = useRouter();
  const { i18n } = useTranslation();
  const params = useLocalSearchParams<{ surah: string; step: string; scenario?: string }>();
  const surah = parseSurahParam(params.surah);
  const step = parseStepParam(params.step);
  const { progress, record } = useMemorizeProgress();
  const texts = useSurahTexts(surah ?? 1);
  const leave = useCallback(
    () => (router.canGoBack() ? router.back() : router.replace(`/memorize/${surah ?? ''}`)),
    [router, surah],
  );
  const scenario = params.scenario;
  const onScore = useCallback(
    (score: number) => {
      if (surah !== null && step !== null) record(surah, step, score);
    },
    [record, step, surah],
  );
  if (surah === null) return <Redirect href="/memorize" />;
  if (step === null || !openSteps(stepScoresOf(progress, surah)).includes(step)) {
    return <Redirect href={`/memorize/${surah}`} />;
  }
  // The texts come from the bundled data: this lasts an instant.
  if (texts === null)
    return (
      <Screen background="paper" testID="memorize-loading">
        {null}
      </Screen>
    );
  const info = quranStructure.surah(surah);
  const title = i18n.language === 'ar' ? info.nameArabic : info.nameTransliterated;
  if (step === 'read') {
    return (
      <ReadStep
        title={title}
        texts={texts}
        onDone={() => {
          record(surah, 'read', 1);
          leave();
        }}
        onLeave={leave}
      />
    );
  }
  if (step === 'by-heart') {
    return (
      <RecitalScreen
        title={title}
        texts={texts}
        createEngine={() => createRecitalEngine(scenario, texts.heardWords)}
        onScore={onScore}
        onReview={() => router.replace(`/memorize/${surah}/read`)}
        onLeave={leave}
      />
    );
  }
  return (
    <RoundScreen
      step={step}
      title={title}
      texts={texts}
      seed={surah * 31}
      createVoiceEngine={(expected) =>
        createRecitalEngine(scenario === undefined ? undefined : 'recital', expected)
      }
      onScore={onScore}
      onLeave={leave}
    />
  );
}
