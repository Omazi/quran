import { useLocalSearchParams, useRouter } from 'expo-router';

import { MemorialBornPage } from '@/features/memorial';

/** 2. « Son jardin est né », and the invitation. It only composes. */
export default function MemorialBornRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  return (
    <MemorialBornPage
      id={id}
      onChoose={() => router.replace(`/memorial/${id}/choose`)}
      onBack={() => router.replace('/friends')}
    />
  );
}
