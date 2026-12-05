import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { deviceNotificationPermissions } from '@/data/notifications';
import { noteGestureStart } from '@/features/diagnostics';
import { askThreshold } from '@/features/launch';
import {
  OnboardingScreen,
  useFatihaPage,
  useIntroduction,
  useOnboarding,
} from '@/features/onboarding';
import {
  screenCheckPage,
  screenCheckPagerDriver,
  screenCheckRevived,
} from '@/features/screen-check';

/**
 * The introduction. At the first launch it is four pages (D113) with no way out but the last one:
 * « Créer mon jardin » asks the phone's alert right away when the reminder is on, then the end of
 * the launch's drop opens the water on the garden, with `?welcome=1` (the home then offers an
 * account). Opened again from the settings, it is the eleven pages, sits on the tabs and shows the
 * system's back button.
 */
export default function OnboardingRoute() {
  const router = useRouter();
  // `?page=N` opens a page of the flow, `?revived=1` its page 3 with the water back, in the iOS
  // check's build only (src/features/screen-check).
  const { page, revived } = useLocalSearchParams<{ page?: string; revived?: string }>();
  const introduction = useIntroduction();
  const checkedPage = screenCheckPage(page, introduction.pages.length);
  const fatiha = useFatihaPage();
  const { model, actions } = useOnboarding({
    notifications: deviceNotificationPermissions,
    introduction,
    initialPageIndex: checkedPage === null ? 0 : checkedPage - 1,
    startsRevived: screenCheckRevived(revived),
    onFinished: ({ isReplay, from }) => {
      // First launch: the water rises from the button, and the garden is put under it (D113).
      if (!isReplay) {
        askThreshold({
          from,
          onCovered: () => router.replace({ pathname: '/(tabs)', params: { welcome: '1' } }),
        });
      }
      // Opened by a link, the introduction has no screen behind it to go back to.
      else if (router.canGoBack()) router.back();
      else router.replace('/(tabs)');
    },
  });
  return (
    <>
      {/* The pages are swiped up and down; the back swipe is left to the back button. Opened
          again, the system's bar floats over the sky of the introduction. */}
      <Stack.Screen
        options={{
          headerShown: model.isReplay,
          headerTransparent: model.isReplay,
          gestureEnabled: false,
        }}
      />
      <OnboardingScreen
        model={model}
        actions={actions}
        fatiha={fatiha}
        // The iOS check's automatic swipe (null in every build a person uses).
        renderDriver={screenCheckPagerDriver ?? undefined}
        onTouchStart={() => noteGestureStart('onboarding-pager')}
      />
    </>
  );
}
