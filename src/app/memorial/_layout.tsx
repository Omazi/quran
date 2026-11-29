import { Stack } from 'expo-router';

/**
 * « Lire pour un défunt » (D59): its own stack over the tabs. Each screen draws its sky and sets
 * the system bar over it (transparent, the back button alone: `MemorialBar`).
 */
export default function MemorialLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
