import { router, useIsFocused, useLocalSearchParams, useNavigation } from 'expo-router';
import { useCallback } from 'react';

import { FriendGardenPage } from '@/features/friends';
import { parseBadgeParam } from '@/features/gardens';

/**
 * The garden of one of a friend's badges, opened from their page (`?id=…&badge=khatma-2` or
 * `badge=current`), pushed inside the tab so the tab bar stays (tab-bars.md › Best practices). It
 * only composes.
 */
export default function FriendGardenRoute() {
  const { id, badge } = useLocalSearchParams<{ id: string; badge?: string }>();
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const onTitle = useCallback((title: string) => navigation.setOptions({ title }), [navigation]);
  return (
    <FriendGardenPage
      userId={id}
      badge={parseBadgeParam(badge)}
      goBack={() => router.back()}
      onTitle={onTitle}
      isFocused={isFocused}
    />
  );
}
