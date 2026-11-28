import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';

import { PathScreen, parseSurahParam } from '@/features/memorize';

/** `/memorize/1`: the path of a surah. Another address leads back to the choice of a surah. */
export default function MemorizePathRoute() {
  const router = useRouter();
  const { surah: param } = useLocalSearchParams<{ surah: string }>();
  const surah = parseSurahParam(param);
  if (surah === null) return <Redirect href="/memorize" />;
  return (
    <PathScreen
      surah={surah}
      onOpenStep={(step) => router.push(`/memorize/${surah}/${step}`)}
      onLeave={() => (router.canGoBack() ? router.back() : router.replace('/memorize'))}
    />
  );
}
