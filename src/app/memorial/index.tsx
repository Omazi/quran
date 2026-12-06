import { useRouter } from 'expo-router';

import { MemorialIntroPage } from '@/features/memorial';

/**
 * 1. The presentation of « Lire pour un défunt ». It only composes. « Commencer » takes its place,
 * so that going back from the khatma made leads to Proches, never to the presentation again
 * (review of 6 December 2026, bug 13).
 */
export default function MemorialIntroRoute() {
  const router = useRouter();
  return <MemorialIntroPage onStart={() => router.replace('/memorial/new')} />;
}
