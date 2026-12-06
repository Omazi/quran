import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';

import { MemorialJoinPage } from '@/features/memorial';

/**
 * The invitation link `quranapp://khatma/<CODE>` (D59): the khatma's grid when this phone has it;
 * otherwise, with no server yet, the calm line that says the link does not reach another phone.
 */
export default function JoinKhatmaRoute() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const router = useRouter();
  return (
    <MemorialJoinPage
      code={code}
      onFound={(id) => <Redirect href={`/memorial/${id}/choose`} />}
      onBack={() => router.replace('/friends')}
    />
  );
}
