import { useIsFocused, useLocalSearchParams } from 'expo-router';

import { GardenViewerScreen } from '@/features/gardens';
import { useOwnGardenView } from '@/features/profile';

/**
 * The garden of one of the person's badges, opened from the profile (`/garden-view?badge=…`):
 * a completed khatma's garden whole, the garden in progress as it is now. It only composes.
 */
export default function GardenViewRoute() {
  const { badge } = useLocalSearchParams<{ badge?: string }>();
  const view = useOwnGardenView(badge);
  const isFocused = useIsFocused();
  return <GardenViewerScreen view={view} isFocused={isFocused} />;
}
