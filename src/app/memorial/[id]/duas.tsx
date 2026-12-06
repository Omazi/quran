import { useLocalSearchParams, useRouter } from 'expo-router';

import { MemorialDuasPage } from '@/features/memorial';

/** 7. The duas of the Quran, for the person. It only composes. */
export default function MemorialDuasRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  return <MemorialDuasPage id={id} onBack={() => router.replace('/friends')} />;
}
