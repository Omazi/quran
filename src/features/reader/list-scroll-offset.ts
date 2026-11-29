import type { FlatList } from 'react-native';
import { useScrollOffset, type AnimatedRef, type SharedValue } from 'react-native-reanimated';

/**
 * Keeps `offset` at the list's scroll offset on the UI thread, from the native scroll events
 * themselves (Reanimated's `useScrollOffset`): what the reader's drop follows (D65) without a
 * React render per event. Its own module so that tests, which have no native list, can play the
 * events into `offset` instead.
 */
export function useListScrollOffset<Item>(
  list: AnimatedRef<FlatList<Item>>,
  offset: SharedValue<number>,
): void {
  useScrollOffset(list, offset);
}
