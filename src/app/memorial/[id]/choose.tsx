import { useLocalSearchParams, useRouter } from 'expo-router';

import { MemorialChoosePage } from '@/features/memorial';

/** 3. « Choisis ta part ». It only composes. */
export default function MemorialChooseRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  return (
    <MemorialChoosePage
      id={id}
      onRead={(page) => {
        // Back from the reader leads to the khatma, not to the grid.
        router.replace(`/memorial/${id}`);
        router.push(`/reader/${page}?memorial=${id}`);
      }}
      onLater={() => router.replace(`/memorial/${id}`)}
      onBack={() => router.replace('/friends')}
    />
  );
}
