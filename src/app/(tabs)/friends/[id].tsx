import { router, Stack, useIsFocused, useLocalSearchParams, useNavigation } from 'expo-router';
import { useCallback } from 'react';
import { Platform } from 'react-native';

import { FriendPage, type FriendOptionsMenu } from '@/features/friends';
import { badgeParam } from '@/features/gardens';
import { useResumePage } from '@/features/reader';
import { colorValuesFor } from '@/ui';

/**
 * The system's More menu in the navigation bar: an ellipsis that opens a menu, its items in red
 * (pull-down-buttons.md › Mobile). Only iOS and Android have it; the web keeps the buttons at the
 * end of the page.
 */
function renderOptions(menu: FriendOptionsMenu) {
  return (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.Menu icon="ellipsis" accessibilityLabel={menu.label}>
        {menu.items.map((item) => (
          <Stack.Toolbar.MenuAction
            key={item.label}
            destructive={item.isDestructive}
            onPress={item.onPress}
          >
            {item.label}
          </Stack.Toolbar.MenuAction>
        ))}
      </Stack.Toolbar.Menu>
    </Stack.Toolbar>
  );
}

/**
 * A friend's page. The title, "Le jardin de …", goes to the native bar once known; "Lire et
 * arroser" opens the reader where the person resumes, as on the home screen; a badge opens its
 * garden.
 */
export default function FriendRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const resumePage = useResumePage();
  const onTitle = useCallback((title: string) => navigation.setOptions({ title }), [navigation]);
  // The bar floats over the friend's sky (D94): its words take the sky's appearance.
  const onBarAppearance = useCallback(
    (appearance: 'light' | 'dark') => {
      const { heading } = colorValuesFor(appearance);
      navigation.setOptions({ headerTintColor: heading, headerTitleStyle: { color: heading } });
    },
    [navigation],
  );
  // The page stays mounted in the tab when another tab is chosen: its garden lets its GL go (D57).
  const isFocused = useIsFocused();
  return (
    <FriendPage
      userId={id}
      isFocused={isFocused}
      goBack={() => router.back()}
      onTitle={onTitle}
      onBarAppearance={onBarAppearance}
      openReader={() => router.push(`/reader/${resumePage}`)}
      renderOptions={Platform.OS === 'web' ? undefined : renderOptions}
      openBadgeGarden={(badge) =>
        router.push({ pathname: '/friends/garden', params: { id, badge: badgeParam(badge) } })
      }
    />
  );
}
