import { useFonts } from 'expo-font';
import { getLocales } from 'expo-localization';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { createDeviceProgressBackup, deviceStorage } from '@/data/storage';
import { AccountFlowHost } from '@/features/account';
import { LaunchOverlay, useLaunch } from '@/features/launch';
import { createSyncClock } from '@/data/sync';
import {
  ClosureSheet,
  DiagnosticBoundary,
  DiagnosticsProvider,
  startDiagnostics,
  useRouteBreadcrumbs,
} from '@/features/diagnostics';
import { useFeedbackSetup } from '@/features/feedback';
import { appSyncSession } from '@/features/friends';
import { CELEBRATION_PATH, useKhatmaCelebration } from '@/features/gardens';
import { passageScreenOptions, useSkyChrome } from '@/features/home';
import { useForegroundTimeRecording } from '@/features/profile';
import { useNotificationTaps, useReminderSync } from '@/features/reminders';
import {
  deviceWritingDirection,
  sharedAppearanceStore,
  useAppStartup,
  type StartupDependencies,
} from '@/features/settings';
import {
  ScreenCheckAutoRun,
  ScreenCheckRestSignal,
  ScreenCheckVoiceProof,
  screenCheckLaunch,
  screenCheckLaunchHold,
} from '@/features/screen-check';
import { SyncProvider, useAppSync, type AppSyncDependencies } from '@/features/sync';
import { useWidgetSync } from '@/features/widgets';
import { AppStoreProvider } from '@/store';
import {
  appFonts,
  barInkOf,
  pushedPageOptions,
  useColorValues,
  useStatusBarStyleOf,
  verseSheetShapes,
  recitationShapes,
} from '@/ui';

// The app has been closing by itself on some phones with no log to read: before anything else
// loads, the diagnostics start (the record of a fatal error, the trail, the error screen's
// memory). See src/features/diagnostics.
const diagnostics = startDiagnostics();

// The error screen of expo-router for an error of this layout itself; the errors of the screens
// below are caught by the `DiagnosticBoundary` around the stack, which also knows the components.
export { ErrorBoundary } from '@/features/diagnostics';

// The native launch screen (the flat paper, the warm black at night) stays until the launch
// overlay has taken its place; the overlay then lays the gold, writes the name, lets its drop fall
// and opens the page onto the first screen (« La page enluminée », D140).
void SplashScreen.preventAutoHideAsync();

const hideSplash = () => SplashScreen.hide();
const readReducedMotion = () => AccessibilityInfo.isReduceMotionEnabled();
/** The clock of the sync: the phone's, corrected by the server's once it has answered. */
const SYNC_CLOCK = createSyncClock();

const STARTUP: StartupDependencies = {
  storage: deviceStorage,
  now: SYNC_CLOCK.now,
  // The copy of the progress in the person's iCloud, where the app was built with it.
  backup: createDeviceProgressBackup(),
  direction: deviceWritingDirection,
  getDeviceLanguageCodes: () => getLocales().map((locale) => locale.languageCode),
  appearance: sharedAppearanceStore(),
};

/**
 * The sync with the person's account (docs/specs/sync.md). With the `friendsAnonymous` flag, the
 * anonymous account of the phone, made silently on the first sync (docs/AUTH-SETUP.md); without
 * it, null: the sign-in of the demonstration is not an account. With no account the progress is
 * saved on the phone (and in its iCloud or Google backup), and the settings say so.
 */
const SYNC: AppSyncDependencies = { clock: SYNC_CLOCK, session: appSyncSession() };

/** The celebration of a completed khatma, over whatever screen the person is on (D46). */
const openKhatmaCelebration = (khatm: number) =>
  router.push({ pathname: CELEBRATION_PATH, params: { khatm: String(khatm) } });

/**
 * Root of the app. It starts everything the first screen needs (the Quran fonts, the saved
 * settings, the language and the writing direction), counts the time spent in the app, keeps the
 * reminders scheduled, then hands over to the routes: `index`
 * sends a first launch to the introduction and everyone else to the tabs. The launch overlay
 * covers it from the first frame and fades out once the first screen is ready.
 */
export default function RootLayout() {
  // The interface uses the system fonts: a Quran font that fails to load must not block the app.
  const [areFontsLoaded, fontError] = useFonts(appFonts);
  const startedApp = useAppStartup(STARTUP);
  const sync = useAppSync(startedApp?.store ?? null, SYNC);
  // Sounds and haptics: the person's switches, the sounds loaded in advance, the silences.
  useFeedbackSetup(startedApp?.store ?? null);
  const isReady = startedApp !== null && (areFontsLoaded || fontError !== null);

  const launch = useLaunch({
    isReady,
    // The introduction plays its own drop on the same water (D61): the launch then only writes.
    opensOnIntroduction:
      startedApp === null ? null : !startedApp.store.getState().settings.onboardingCompleted,
    hideSplash,
    readReducedMotion,
    // The iOS check's pictures of each screen: no animation in front of them, unless the picture is
    // of the launch itself, held at an instant (D140). Both null in any other build.
    isSkipped: screenCheckLaunch !== null && screenCheckLaunchHold === null,
    heldAt: screenCheckLaunchHold,
  });

  return (
    <View style={styles.root}>
      {isReady ? (
        <AppStoreProvider store={startedApp.store}>
          <SyncProvider source={sync}>
            <DiagnosticsProvider diagnostics={diagnostics}>
              {/* The iOS check is told when the home screen can be photographed (D117); before
                  the screens, which take what it gives them when they mount (null in every build
                  a person uses). */}
              {ScreenCheckRestSignal === null || screenCheckLaunch === null ? null : (
                <ScreenCheckRestSignal launch={screenCheckLaunch} />
              )}
              <RootStack />
              {/* The iOS check's automatic swipe and garden run (null in every build a person uses). */}
              {ScreenCheckAutoRun === null ? null : <ScreenCheckAutoRun />}
              {/* The iOS check's voice proof: recordings played to the real engine (same rule). */}
              {ScreenCheckVoiceProof === null ? null : <ScreenCheckVoiceProof />}
              {/* "L'app s'est fermée la dernière fois", once, when the app saw why. Never in the iOS
                  check's launches: the check ends the app in front between two screens, which the
                  session journal (D52) rightly reads as a native closure, and the sheet then
                  covered every picture (iOS check of 28 November 2026). */}
              {launch.isShown || screenCheckLaunch !== null ? null : <ClosureSheet />}
              {/* The account flow over the garden (docs/design/compte), and the links of its
                  e-mails; never over the launch animation. */}
              <AccountFlow isEnabled={!launch.isShown} />
            </DiagnosticsProvider>
          </SyncProvider>
        </AppStoreProvider>
      ) : null}
      {launch.isShown ? (
        <LaunchOverlay
          plan={launch.plan}
          isLeaving={launch.isLeaving}
          clock={launch.clock}
          onLayout={launch.onLayout}
          onTouch={launch.onTouch}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});

/** The account flow, in the glass of the sky of the hour (night glass at night). */
function AccountFlow({ isEnabled }: { isEnabled: boolean }) {
  const chrome = useSkyChrome();
  return (
    <AccountFlowHost appearance={chrome.appearance} veil={chrome.panelVeil} isEnabled={isEnabled} />
  );
}

function RootStack() {
  // The time spent in the app and in the reader, for the statistics (D37).
  useForegroundTimeRecording();
  // The reminders of the settings, scheduled as local notifications, and where a tap on one leads
  // (D13, docs/specs/reminders.md).
  useReminderSync();
  useNotificationTaps();
  // « Mon jardin » on the home screen and the Lock Screen: the snapshot it reads, 21 days ahead
  // (D80, src/features/widgets).
  useWidgetSync();
  // Each screen opened goes in the trail kept for the diagnostics.
  useRouteBreadcrumbs();
  // A completed khatma is celebrated once, as soon as it is (D46). The iOS check opens its own.
  useKhatmaCelebration({
    open: openKhatmaCelebration,
    isEnabled: screenCheckLaunch === null,
  });
  const { t } = useTranslation('onboarding');
  const { t: tSettings } = useTranslation('settings');
  const colors = useColorValues();
  // The settings page of the profile opens over the tabs with the system bar (deviations 52 and
  // 101). Its colours are plain values of the appearance: a dynamic colour given to the bar was
  // resolved as light, so the dark appearance had a cream bar over a dark page.
  const pushedPage = pushedPageOptions(colors);
  // The status bar of the screens that draw their own sky or paper. On iOS only the screen's own
  // option counts (react-native-screens decides for the root view controller): the StatusBar
  // component had no effect (audit of 27 November 2026, I3, `src/ui/status-bar-style.ts`).
  const tabsBar = useStatusBarStyleOf('tabs');
  const readerBar = useStatusBarStyleOf('reader');
  const onboardingBar = useStatusBarStyleOf('onboarding');
  const celebrationBar = useStatusBarStyleOf('celebration');
  return (
    <DiagnosticBoundary>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(tabs)" options={{ statusBarStyle: tabsBar }} />
        <Stack.Screen name="+not-found" />
        {/* Opened from the last row of the profile, with the system bar, its title and its back
            button, (deviation 52). */}
        <Stack.Screen name="settings" options={{ ...pushedPage, title: tSettings('title') }} />
        {/* Réglages › Notifications and its night (D100), pushed from the settings. */}
        <Stack.Screen
          name="notifications"
          options={{ ...pushedPage, title: tSettings('notifications.title') }}
        />
        <Stack.Screen
          name="notifications-night"
          options={{ ...pushedPage, title: tSettings('notifications.calm.night') }}
        />
        {/* "Mes jardins", opened from the profile: the system bar and back button, the large
            title in the page (path.png). */}
        <Stack.Screen name="my-gardens" options={{ ...pushedPage, title: '' }} />
        {/* The garden of a badge, opened from the profile: the system bar and back button. */}
        <Stack.Screen name="garden-view" options={{ ...pushedPage, title: '' }} />
        {/* "Mentions et licences", opened from the bottom of the settings, as they are. */}
        <Stack.Screen
          name="licences"
          options={{ ...pushedPage, title: tSettings('licences.title') }}
        />
        {/* The celebration of a completed khatma covers everything; its close button and its
            one action lead out (khatm.png). */}
        <Stack.Screen
          name="khatma-complete"
          options={{
            presentation: 'fullScreenModal',
            animation: 'fade',
            gestureEnabled: false,
            statusBarStyle: celebrationBar,
          }}
        />
        {/* The reader: the system navigation bar floats over the page (the reader hides and shows
            it), with the system's back button, a chevron alone (toolbars.md › Navigation). */}
        <Stack.Screen
          name="reader/[page]"
          options={({ route }) => ({
            headerShown: true,
            headerTransparent: true,
            headerTintColor: colors.actionTint,
            headerBackButtonDisplayMode: 'minimal',
            statusBarStyle: readerBar,
            // Opened by "Lire et arroser", the page has already risen from the button.
            ...passageScreenOptions(route.params),
          })}
        />
        {/* « Comprendre », the sheet of a verse (D99): the system's sheet, at half height then
            full (sheets.md › Mobile: the medium detent, a grabber, swipe to dismiss). */}
        <Stack.Screen
          name="verse"
          options={{
            presentation: 'formSheet',
            sheetAllowedDetents: [...verseSheetShapes.detents],
            sheetGrabberVisible: true,
            contentStyle: { backgroundColor: colors.canvas },
          }}
        />
        {/* « Écouter » (D103): the system's sheet, full height (its views — the player, the
            reciters, « Répéter », the downloads — need the room: sheets.md › Mobile, a sheet more
            useful at full height), with its grabber, swiped down to close. */}
        <Stack.Screen
          name="listen"
          options={{
            presentation: 'formSheet',
            sheetAllowedDetents: [...recitationShapes.sheetDetents],
            sheetGrabberVisible: true,
            contentStyle: { backgroundColor: colors.canvas },
          }}
        />
        {/* « Reconnaître », on the deep water (D89): always dark, so the status bar is light
            whatever the phone's appearance (status-bars.md). Opened by a passage of the home
            screen, the rosette has already grown there. */}
        <Stack.Screen
          name="listening"
          options={({ route }) => ({
            ...passageScreenOptions(route.params),
            statusBarStyle: 'light',
          })}
        />
        {/* Its header, with the system's back button, is only shown when the introduction is
            opened again from the settings (see onboarding/index.tsx). */}
        <Stack.Screen
          name="onboarding/index"
          options={{
            title: t('replayTitle'),
            // The title and the back button follow the sky, as the time and the battery do: light
            // over a dark top, the page's ink elsewhere (review of 6 December 2026, bug 2).
            headerTintColor: barInkOf(onboardingBar, colors.ink),
            statusBarStyle: onboardingBar,
          }}
        />
      </Stack>
    </DiagnosticBoundary>
  );
}
