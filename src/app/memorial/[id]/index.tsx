import { useLocalSearchParams, useRouter } from 'expo-router';

import { MemorialKhatmaPage } from '@/features/memorial';

/** 4, 5 and 8. The shared khatma under the sky of the hour, or its completion. It only composes. */
export default function MemorialKhatmaRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  return (
    <MemorialKhatmaPage
      id={id}
      onOpenGrid={() => router.push(`/memorial/${id}/choose`)}
      onRead={(page) => router.push(`/reader/${page}?memorial=${id}`)}
      onDuas={() => router.push(`/memorial/${id}/duas`)}
      onStarted={(next) => router.replace(`/memorial/${next}/born`)}
      onBack={() => router.replace('/friends')}
    />
  );
}
