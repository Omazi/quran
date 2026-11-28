import { useRouter } from 'expo-router';

import { PickScreen } from '@/features/memorize';

/** `/memorize`: choose a surah to learn. It only composes. */
export default function MemorizePickRoute() {
  const router = useRouter();
  return (
    <PickScreen
      onOpenSurah={(surah) => router.push(`/memorize/${surah}`)}
      onLeave={() => (router.canGoBack() ? router.back() : router.replace('/quran'))}
    />
  );
}
