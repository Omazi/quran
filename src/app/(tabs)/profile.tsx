import { router, useIsFocused } from 'expo-router';
import { Linking } from 'react-native';

import { deviceNotificationPermissions } from '@/data/notifications';
import { useSelfDisplayName } from '@/features/friends';
import { badgeParam, useProgression } from '@/features/gardens';
import {
  ProfileScreen,
  profileHeldDayAsked,
  useProfileGarden,
  useProfileStats,
} from '@/features/profile';
import { useResumeState } from '@/features/reader';
import { deviceWritingDirection, useSettings } from '@/features/settings';
import { useAppStore } from '@/store';

/**
 * The profile tab, « La semaine au jardin » (D134): the person's garden under the sky, their level,
 * what their period grew, « Tes jardins », and the round button that opens the settings page. A
 * blank profile opens the reader where the person resumes, as the home screen does.
 */
export default function ProfileRoute() {
  const { model: stats, actions: statsActions } = useProfileStats();
  const garden = useProfileGarden();
  const progression = useProgression();
  const displayName = useSelfDisplayName();
  const showLevel = useAppStore((state) => state.settings.showLevel);
  const setShowLevel = useAppStore((state) => state.setShowLevel);
  const resume = useResumeState();
  const isFocused = useIsFocused();
  // Only the notice about lost data is shown here; the settings have their own page.
  const { model: settings, actions: settingsActions } = useSettings({
    notifications: deviceNotificationPermissions,
    direction: deviceWritingDirection,
    openSystemSettings: () => {
      void Linking.openSettings();
    },
    openIntroduction: () => router.push('/onboarding'),
  });
  return (
    <ProfileScreen
      stats={stats}
      statsActions={statsActions}
      settings={settings}
      settingsActions={settingsActions}
      garden={garden}
      progression={progression}
      showLevel={showLevel}
      resume={resume}
      displayName={displayName}
      isFocused={isFocused}
      initialHeldDay={profileHeldDayAsked}
      actions={{
        openSettings: () => router.push('/settings'),
        read: () => router.push(`/reader/${resume.page}`),
        openGardens: () => router.push('/my-gardens'),
        setShowLevel,
        openBadgeGarden: (badge) =>
          router.push({ pathname: '/garden-view', params: { badge: badgeParam(badge) } }),
      }}
    />
  );
}
