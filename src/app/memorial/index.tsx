import { useRouter } from 'expo-router';

import { MemorialIntroPage } from '@/features/memorial';

/** 1. The presentation of « Lire pour un défunt ». It only composes. */
export default function MemorialIntroRoute() {
  const router = useRouter();
  return <MemorialIntroPage onStart={() => router.push('/memorial/new')} />;
}
