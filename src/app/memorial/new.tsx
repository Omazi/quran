import { useRouter } from 'expo-router';

import { MemorialNamePage } from '@/features/memorial';

/** Who the khatma is for; once made, its garden is born in place of this screen. */
export default function MemorialNewRoute() {
  const router = useRouter();
  return <MemorialNamePage onCreated={(id) => router.replace(`/memorial/${id}/born`)} />;
}
