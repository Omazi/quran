import { Redirect, Stack } from 'expo-router';

import { isMemorizeEnabled } from '@/features/memorize';

/** The memorization screens draw their own bar. Without the flag, every address leads to the Coran tab. */
export default function MemorizeLayout() {
  if (!isMemorizeEnabled()) return <Redirect href="/quran" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
