import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import type { GardenState } from '@/domain/garden';
import type { Progression } from '@/domain/levels';
import {
  BadgeShelf,
  LevelChip,
  ownShelf,
  ShowLevelCard,
  useBadgeShare,
  type GardenViewBadge,
} from '@/features/gardens';
import { useSkyChrome } from '@/features/home';
import { DataResetNoticeCard, type SettingsActions, type SettingsModel } from '@/features/settings';
import {
  ActionButton,
  AppText,
  layout,
  spacing,
  EdgeVeil,
  useColors,
  useColorValues,
  useSafeInsets,
  useStatusBarStyle,
} from '@/ui';

import { ProfileHero } from './profile-hero';
import { StatsPreviewSection } from './state-preview';
import { StatsSections } from './stats-sections';
import type { ProfileStatsActions, ProfileStatsModel } from './use-profile-stats';

/** What the profile opens: its own actions, the route decides where they lead. */
export interface ProfileActions {
  /** Opens the settings page. */
  readonly openSettings: () => void;
  /** Opens the reader where the person resumes, as « Reprendre page N » does on the home screen. */
  readonly read: () => void;
  /** Opens "Mes jardins", the path of the levels (D46). */
  readonly openGardens: () => void;
  /** Shows or hides the level and badges to friends ("Montrer mon niveau", D46). */
  readonly setShowLevel: (showLevel: boolean) => void;
  /** Opens the garden of a badge: a completed khatma's whole, the one in progress as it is now. */
  readonly openBadgeGarden?: (badge: GardenViewBadge) => void;
}

export interface ProfileScreenProps {
  stats: ProfileStatsModel;
  statsActions: ProfileStatsActions;
  /** For the notice about lost data only: the settings themselves are on their own page. */
  settings: SettingsModel;
  settingsActions: SettingsActions;
  /** The person's garden, or null when it cannot be computed. */
  garden: GardenState | null;
  /** Level, badges and garden in progress (D46), or null when they cannot be computed. */
  progression: Progression | null;
  /** Whether friends see the level and badges. */
  showLevel: boolean;
  /** Where the reader opens from a blank profile, and whether anything was read yet. */
  resume: { readonly page: number; readonly hasStarted: boolean };
  /**
   * The name of the person's account, if any: the title of the profile, and offered for a shared
   * badge, never put there unasked. Without one, the title is the tab's, « Profil ».
   */
  displayName?: string | null;
  /** True while the tab is in front: only then does it ask for its status bar. */
  isFocused?: boolean;
  actions: ProfileActions;
}

/**
 * The "Profil" tab (ui-award `profile.jpg`, step 6, D95). In the order of the mockup
 * (layout.md › Visual hierarchy): the person's garden under the sky of the hour with the settings
 * button over it; the name in the title face and the level; the statistics, one large figure with
 * its days in columns of water and four named figures; the badges with « Mes jardins »;
 * « Montrer mon niveau »; each khatma as the garden it grew. A notice about lost data, when there
 * is one, comes first under the name: the tab's badge points to it (tab-bars.md › Best practices).
 *
 * The question « homme ou femme » is no longer here: it lives in Réglages (« Je suis »), where it
 * always was too (direction › « Le profil s'ouvre sur ce dont on est fier »). One scroll view, so
 * nothing is cut at the largest text sizes (layout.md › Adaptability).
 */
export function ProfileScreen({
  stats,
  statsActions,
  settings,
  settingsActions,
  garden,
  progression,
  showLevel,
  resume,
  displayName = null,
  isFocused = false,
  actions,
}: ProfileScreenProps) {
  const { t } = useTranslation('profile');
  const { t: tGardens } = useTranslation('gardens');
  const colors = useColors();
  const { canvas } = useColorValues();
  const insets = useSafeInsets();
  const chrome = useSkyChrome();
  // The time and the battery follow the sky while it is behind them, then the paper (audit of
  // 27 November 2026, I3).
  const [isOverPaper, setIsOverPaper] = useState(false);
  const overSky = chrome.appearance === 'dark' ? 'light' : 'dark';
  useStatusBarStyle('tabs', isFocused && !isOverPaper ? overSky : null);
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = event.nativeEvent.contentOffset.y > layout.profileSkyHeight;
    if (next !== isOverPaper) setIsOverPaper(next);
  };
  // iOS insets a scroll view for the status bar and the tab bar by itself; elsewhere the safe
  // area is added here (as on the home screen).
  const ownsInsets = Platform.OS !== 'ios';
  const sharing = useBadgeShare({ displayName });
  const name = displayName ?? t('title');
  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]} testID="profile">
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        onScroll={onScroll}
        scrollEventThrottle={SCROLL_EVENT_THROTTLE_MS}
        contentContainerStyle={[
          styles.content,
          ownsInsets ? { paddingTop: insets.top, paddingBottom: insets.bottom } : null,
        ]}
        testID="profile-list"
      >
        <ProfileHero
          chrome={chrome}
          progression={progression}
          garden={garden}
          onOpenSettings={actions.openSettings}
        />
        <View style={styles.flow}>
          <View style={styles.who}>
            <AppText
              variant="largeTitle"
              color="heading"
              accessibilityRole="header"
              style={styles.name}
            >
              {name}
            </AppText>
            {progression === null ? null : (
              <LevelChip
                level={progression.level}
                styleId={progression.styleId}
                testID="profile-level"
              />
            )}
          </View>
          <DataResetNoticeCard model={settings} actions={settingsActions} />
          <StatsSections
            model={stats}
            actions={statsActions}
            onRead={actions.read}
            resume={resume}
          />
          {progression === null ? null : (
            <>
              <View style={styles.sectionHeader}>
                <AppText
                  variant="title2"
                  color="heading"
                  accessibilityRole="header"
                  style={styles.sectionTitle}
                >
                  {tGardens('badges.title')}
                </AppText>
                <ActionButton
                  variant="plain"
                  label={tGardens('badges.seeAll')}
                  onPress={actions.openGardens}
                  fullWidth={false}
                  testID="profile-open-gardens"
                />
              </View>
              <BadgeShelf
                items={ownShelf(progression)}
                surface="paper"
                onShare={(khatm) => {
                  const badge = progression.completed.find((khatma) => khatma.khatm === khatm);
                  if (badge === undefined) return;
                  sharing.share({
                    khatm: badge.khatm,
                    styleId: badge.styleId,
                    completedOn: badge.completedOn,
                    days: badge.daysTaken,
                  });
                }}
                isShareDisabled={sharing.isBusy}
                onOpen={actions.openBadgeGarden}
                testID="profile-badges"
              />
              <ShowLevelCard
                value={showLevel}
                onChange={actions.setShowLevel}
                testID="profile-show-level"
              />
            </>
          )}
          {StatsPreviewSection === null ? null : <StatsPreviewSection />}
        </View>
      </ScrollView>
      {/* What scrolls dies out before it passes under the tab bar (D106, audit 75). */}
      <EdgeVeil bar="tabBar" color={canvas} testID="profile-tab-veil" />
      {/* The card of a shared badge, off screen while a share runs: nothing otherwise. */}
      {sharing.host}
    </View>
  );
}

/** How often the scroll tells where it is: once a frame, enough to switch the status bar. */
const SCROLL_EVENT_THROTTLE_MS = 16;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, paddingBottom: spacing.xl },
  flow: { paddingHorizontal: layout.screenMargin, rowGap: spacing.lg },
  who: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    rowGap: spacing.sm,
    columnGap: spacing.md,
  },
  name: { flexShrink: 1 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: -spacing.sm },
  sectionTitle: { flex: 1 },
});
