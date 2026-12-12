import { Redirect, usePathname } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { useTranslation } from 'react-i18next';

import { DiagnosticBoundary } from '@/features/diagnostics';
import { useFirstDayHidesTabBar } from '@/features/first-day';
import { useIsContemplating, useLaunchHidesTabBar } from '@/features/home';
// The door alone, not the whole listening module (which reaches the reader, then the home screen).
import { useOpenRecognition } from '@/features/listening/use-open-recognition';
import { useAppStore } from '@/store';
import {
  getWritingDirection,
  tabBarColorSchemeOf,
  useColors,
  useReducedMotion,
  useStatusBarStyleOf,
} from '@/ui';

/**
 * The rosette of « Reconnaître », a filled star with its two waves (audit-az mockup `K.rosette`,
 * D106: in outline it read as the settings gear): a template image the bar tints, drawn by
 * `tools/tab-icons/rosette.py` (SKILLS.md, deviation 248: the owner's symbol is not an SF Symbol).
 */
const ROSETTE_ICON: number = require('../../../assets/images/tabs/recognize.png');

// The error screen of expo-router for an error of this layout itself (src/features/diagnostics).
export { ErrorBoundary } from '@/features/diagnostics';

/**
 * The sections of the app in the system tab bar: one word and one symbol each, always visible
 * (tab-bars.md › Best practices). On iOS 26 the system draws the bar itself, on Liquid Glass
 * floating over the content, with the selected tab in its own pill (tab-bars.md › Phone (iOS)):
 * the validated mockup's capsule (maquette-wow, `.tabbar`). Its symbols are the outline ones of
 * that mockup, owner's decision of 27 November 2026, where the guideline prefers filled ones
 * (deviation 175). The selected tab takes the forest green of the validated mockups, the app's
 * action colour (owner's decision, 25 November 2026).
 */
export default function TabsLayout() {
  const { t } = useTranslation('common');
  const colors = useColors();
  const hasFinishedIntroduction = useAppStore((state) => state.settings.onboardingCompleted);
  // Stored data that could not be read back is explained in the profile: the badge leads there
  // (tab-bars.md › Best practices: a badge for critical information).
  const hasNoticeInProfile = useAppStore((state) => state.dataResetNotice !== null);
  // Over the home sky the tab bar follows the sky like the status bar: dark at night even with the
  // phone in light mode (audit of 27 November 2026, I3). The phone's own on the other tabs.
  const colorScheme = tabBarColorSchemeOf(useStatusBarStyleOf('tabs'));
  // « Contempler » (v3): while the home garden is contemplated, the bar steps aside with the rest
  // of the interface, the system's own way (expo-router 58 `NativeTabs` › `hidden`); at once with
  // Reduce Motion (› `disableHiddenAnimation`).
  const isContemplating = useIsContemplating();
  // The launch's page opens on the garden alone (D140, second round): the bar is part of the foot
  // of the home, and comes back with the last of the paper. Never with Reduce Motion, where the
  // page simply fades over the home as it is.
  const isArrivingFromLaunch = useLaunchHidesTabBar();
  const isMotionReduced = useReducedMotion();
  const openRecognition = useOpenRecognition();
  // The first day is told by the home itself (D150): the bar waits for its end, under the goal's
  // sheet that goes down.
  const isTellingFirstDay = useFirstDayHidesTabBar();
  const pathname = usePathname();

  // A link that opens the app on another tab must not skip the first day: the home tells it.
  if (!hasFinishedIntroduction && pathname !== '/') return <Redirect href="/(tabs)" />;
  return (
    <DiagnosticBoundary>
      <NativeTabs
        tintColor={colors.actionTint}
        hidden={isContemplating || isArrivingFromLaunch || isTellingFirstDay}
        disableHiddenAnimation={isMotionReduced}
        // The native tab bar follows the direction of the system, not the one React Native was
        // started with: it has to be told (react-native-screens, `TabsHost` › `direction`). Its
        // `colorScheme` sets the interface style of the tab controller at once.
        unstable_nativeProps={{ direction: getWritingDirection(), colorScheme }}
      >
        <NativeTabs.Trigger name="index">
          <NativeTabs.Trigger.Icon sf="leaf" md="eco" />
          <NativeTabs.Trigger.Label>{t('tabs.garden')}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="quran">
          <NativeTabs.Trigger.Icon sf="book" md="menu_book" />
          <NativeTabs.Trigger.Label>{t('tabs.quran')}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        {/* Friends, between the Quran and the last tab, as in the validated home screen
            (docs/design/accueil.png). */}
        <NativeTabs.Trigger name="friends">
          <NativeTabs.Trigger.Icon sf="person.2" md="group" />
          <NativeTabs.Trigger.Label>{t('tabs.friends')}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        {/* The profile: the reading statistics, then the settings. */}
        <NativeTabs.Trigger name="profile">
          <NativeTabs.Trigger.Icon sf="person" md="account_circle" />
          <NativeTabs.Trigger.Label>{t('tabs.profile')}</NativeTabs.Trigger.Label>
          {/* Left out rather than `hidden`: a badge that has a text is shown whatever `hidden` says
              (expo-router, NativeTabTrigger › appendBadgeOptions). */}
          {hasNoticeInProfile ? (
            <NativeTabs.Trigger.Badge>{t('tabs.attentionBadge')}</NativeTabs.Trigger.Badge>
          ) : null}
        </NativeTabs.Trigger>
        {/* « Reconnaître » (D89, owner's answer 3 of 30 November 2026): the rosette at the trailing
            end of the bar, where iOS puts its search tab (tab-bars.md › Phone (iOS): « a dedicated
            search tab at the trailing end »; `role="search"`, iOS 26.1 and later: a round of glass
            beside the four tabs, without a word under it). It is a door, not a section: it cannot
            be selected (`disabled`, the native selection is prevented without greying it), and a
            tap opens the listening over the current tab, the microphone starting at once
            (`useOpenRecognition`). VoiceOver hears its name. */}
        <NativeTabs.Trigger
          name="recognize"
          role="search"
          disableAutomaticSearchActivation
          disabled
          accessibilityLabel={t('tabs.recognizeLabel')}
          testID="tab-recognize"
          listeners={{
            tabPress: (event) => {
              if (event.data.isPrevented) openRecognition();
            },
          }}
        >
          <NativeTabs.Trigger.Icon src={ROSETTE_ICON} renderingMode="template" />
          <NativeTabs.Trigger.Label hidden>{t('tabs.recognize')}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      </NativeTabs>
    </DiagnosticBoundary>
  );
}
