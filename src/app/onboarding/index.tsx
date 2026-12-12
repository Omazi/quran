import { Redirect, Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { deviceNotificationPermissions } from '@/data/notifications';
import { noteGestureStart } from '@/features/diagnostics';
import {
  OnboardingScreen,
  useFatihaPage,
  useIntroduction,
  useOnboarding,
} from '@/features/onboarding';
import { screenCheckPage, screenCheckPagerDriver } from '@/features/screen-check';
import { useAppStore } from '@/store';

/**
 * Réglages › Revoir la présentation: the eleven pages, over the tabs, with the system's back
 * button. The first day is no longer told here: the home tells it itself (D150), so a first launch
 * that lands here (a link) is sent to the home.
 */
export default function OnboardingRoute() {
  const router = useRouter();
  const hasFinishedIntroduction = useAppStore((state) => state.settings.onboardingCompleted);
  // `?page=N` opens a page of the flow in the iOS check's build only (src/features/screen-check).
  const { page } = useLocalSearchParams<{ page?: string }>();
  const introduction = useIntroduction();
  const checkedPage = screenCheckPage(page, introduction.pages.length);
  const fatiha = useFatihaPage();
  const { model, actions } = useOnboarding({
    notifications: deviceNotificationPermissions,
    introduction,
    initialPageIndex: checkedPage === null ? 0 : checkedPage - 1,
    onFinished: () => {
      // Opened by a link, the presentation has no screen behind it to go back to.
      if (router.canGoBack()) router.back();
      else router.replace('/(tabs)');
    },
  });
  if (!hasFinishedIntroduction && !model.isReplay) return <Redirect href="/(tabs)" />;
  return (
    <>
      {/* The pages are swiped up and down; the back swipe is left to the back button. The
          system's bar floats over the sky of the presentation. */}
      <Stack.Screen
        options={{ headerShown: true, headerTransparent: true, gestureEnabled: false }}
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
