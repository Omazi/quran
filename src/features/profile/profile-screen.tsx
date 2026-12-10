import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Platform,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import type { GardenState } from '@/domain/garden';
import type { Progression } from '@/domain/levels';
import { playHaptic } from '@/features/feedback';
import { useGenderedTranslation } from '@/features/gender';
import { ShowLevelCard, type GardenViewBadge } from '@/features/gardens';
import { useSkyChrome } from '@/features/home';
import { publishHandle } from '@/features/screen-check/handles';
import { DataResetNoticeCard, type SettingsActions, type SettingsModel } from '@/features/settings';
import {
  ActionButton,
  AppText,
  Card,
  EdgeVeil,
  Icon,
  layout,
  ProgressIndicator,
  profileShapes,
  spacing,
  useColors,
  useColorValues,
  useSafeInsets,
  useStatusBarStyle,
  WaterCanal,
} from '@/ui';

import { PROFILE_SYMBOLS } from './config';
import { GardensBand } from './gardens-band';
import type { ProfileWords } from './new-things';
import { ProfileHero, type PortraitView } from './profile-hero';
import { StatsPreviewSection } from './state-preview';
import type { ProfileStatsActions, ProfileStatsModel } from './use-profile-stats';
import { formatDayLong } from './format';
import { arrivalsOf, canalSlotsOf, WeekStory, type HeldDay } from './week-story';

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
  /** Opens the garden of a badge (kept for the route; the profile's band opens « Mes jardins »). */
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
  /** The name of the person's account, if any: the title. Without one, « Profil ». */
  displayName?: string | null;
  /** True while the tab is in front: only then does it ask for its status bar. */
  isFocused?: boolean;
  /** A day of the canal held from the start (the check's picture « le doigt sur mardi »). */
  initialHeldDay?: number | null;
  actions: ProfileActions;
}

/**
 * The « Profil » tab, « La semaine au jardin » (D134, maquette validée le 8 décembre 2026), in the
 * order of the mockup (layout.md › Visual hierarchy): the sky of the hour with the person's name,
 * level and the settings button; the garden in progress in its portrait; the period told (what it
 * grew, the canal of its days, the hasanat and the facts, the source of the estimate); « Tes
 * jardins »; « Montrer mon niveau ». A notice about lost data, when there is one, comes first under
 * the garden: the tab's badge points to it (tab-bars.md › Best practices). One scroll view, so
 * nothing is cut at the largest text sizes (layout.md › Adaptability).
 *
 * The finger on the canal holds a day: its slab lit, a selection tick, its line, its hasanat, the
 * garden of that evening with what arrived that day in its glow; lifted, all comes back to today
 * (charts.md › Let people interact with the data). A name of the sentence lights its element while
 * the finger rests on it.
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
  initialHeldDay = null,
  actions,
}: ProfileScreenProps) {
  const { t } = useGenderedTranslation('profile');
  const { t: tGarden } = useTranslation('garden');
  const { t: tHome } = useGenderedTranslation('home');
  const { i18n } = useTranslation('profile');
  const colors = useColors();
  const { canvas } = useColorValues();
  const insets = useSafeInsets();
  const { width } = useWindowDimensions();
  const chrome = useSkyChrome();
  const [heldIndex, setHeldIndex] = useState<number | null>(initialHeldDay);
  const [focus, setFocus] = useState<string | null>(null);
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
  const words: ProfileWords = { profile: t, garden: tGarden };
  const name = displayName ?? t('title');
  const ready = stats.status === 'ready' ? stats : null;
  const isFirstDay = ready !== null && !ready.stats.hasRead;

  // For the check's photograph (D117, as the home screen): calm once the figures are on the
  // screen (or their failure is said). In the app people have, publishing keeps nothing.
  const isCalm = useRef(false);
  useEffect(() => {
    isCalm.current = stats.status !== 'loading';
  }, [stats.status]);
  useEffect(() => publishHandle('profile-rest', () => isCalm.current), []);

  // The day held on the canal: a past or present slab, its arrivals, the garden of that evening.
  const bars = ready?.stats.chart.bars ?? [];
  const heldBar = heldIndex === null ? undefined : bars[heldIndex];
  const held: HeldDay | null =
    ready === null || heldBar === undefined || heldBar.isFuture || isFirstDay
      ? null
      : {
          index: heldIndex ?? 0,
          bar: heldBar,
          arrivals: arrivalsOf(heldBar, ready.stats.chartArrivals),
        };
  const hold = (index: number | null) => {
    if (index === heldIndex) return;
    // A selection tick as the finger reaches another day (playing-haptics.md › Selection).
    if (index !== null) playHaptic('selection');
    setHeldIndex(index);
  };

  const now: PortraitView = {
    hizbDone:
      progression === null || (!progression.hasStarted && progression.currentKhatm > 1)
        ? 0
        : progression.hizbCompleted,
    pagesInHizb: 0,
    glow: ready?.stats.growth.arrivals.map((arrival) => arrival.element.id) ?? [],
    focus,
    // Today's portrait thirsts when the garden thirsts (D142, decision D139 point D133-2).
    thirst: garden === null ? null : { water: garden.water, droughtDays: garden.droughtDays },
  };
  let portrait = now;
  if (held !== null && ready !== null) {
    const evening = ready.gardenOn(held.bar.end < ready.today ? held.bar.end : ready.today);
    const lit = held.arrivals.map((arrival) => arrival.element.id);
    // A past evening of the band is shown as it was: watered, whatever the garden does today.
    portrait = { ...evening, glow: lit, focus: lit[0] ?? null, thirst: null };
  }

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
          name={name}
          progression={progression}
          portrait={portrait}
          isActive={isFocused}
          onOpenSettings={actions.openSettings}
        />
        <View style={styles.flow}>
          <DataResetNoticeCard model={settings} actions={settingsActions} />
          {stats.status === 'loading' ? (
            <View style={styles.centered}>
              <ProgressIndicator accessibilityLabel={t('loading')} testID="profile-stats-loading" />
            </View>
          ) : stats.status === 'failed' ? (
            <Card tone="raised" testID="profile-stats-failed">
              <View style={styles.message}>
                <Icon symbol={PROFILE_SYMBOLS.failed} textStyle="title1" color="muted" />
                <AppText variant="headline" align="center">
                  {t('failed.title')}
                </AppText>
                <AppText color="muted" align="center">
                  {t('failed.description')}
                </AppText>
              </View>
            </Card>
          ) : !stats.stats.hasRead ? (
            // The first day (D134): the bare earth above, what it will do, the empty canal, the
            // home's button (writing.md › Provide clear next steps on any blank screens). No zero.
            <View testID="profile-first-day">
              <AppText variant="title2" color="heading" accessibilityRole="header">
                {t('empty.title')}
              </AppText>
              <AppText variant="callout" color="ink2" style={styles.firstWords}>
                {t('empty.description')}
              </AppText>
              <View style={styles.firstCanal}>
                <WaterCanal
                  slots={canalSlotsOf(stats.stats.chart, i18n.language, false)}
                  width={width - 2 * layout.screenMargin}
                  todayIndex={Math.max(
                    0,
                    stats.stats.chart.bars.findIndex((bar) => bar.isCurrent),
                  )}
                  bestIndex={null}
                  selectedIndex={null}
                  onSelect={() => undefined}
                  accessibilityLabel={t('canal.label')}
                  accessibilityValue={t('canal.noReading', {
                    date: formatDayLong(stats.today, i18n.language),
                  })}
                  testID="profile-canal"
                />
              </View>
              <View style={styles.firstButton}>
                <ActionButton
                  label={tHome(resume.hasStarted ? 'actions.resume' : 'actions.start', {
                    page: resume.page,
                  })}
                  symbol={PROFILE_SYMBOLS.drop}
                  onPress={actions.read}
                  testID="profile-read"
                />
              </View>
            </View>
          ) : (
            <WeekStory
              stats={stats.stats}
              period={stats.period}
              onSelectPeriod={(period) => {
                setHeldIndex(null);
                setFocus(null);
                statsActions.selectPeriod(period);
              }}
              held={held}
              onHold={hold}
              focus={focus}
              onFocus={setFocus}
              words={words}
            />
          )}
          {progression === null ? null : (
            <>
              <GardensBand
                progression={progression}
                garden={garden}
                estimatedEnd={
                  ready?.stats.khatmas.find((khatma) => !khatma.isComplete)?.estimatedFinishDate ??
                  null
                }
                dailyGoalPages={ready?.dailyGoalPages ?? 1}
                isFirstDay={isFirstDay}
                onOpen={actions.openGardens}
              />
              <View style={styles.showLevel}>
                <ShowLevelCard
                  value={showLevel}
                  onChange={actions.setShowLevel}
                  testID="profile-show-level"
                />
              </View>
            </>
          )}
          {StatsPreviewSection === null ? null : <StatsPreviewSection />}
        </View>
      </ScrollView>
      {/* What scrolls dies out before it passes under the tab bar (D106, audit 75). */}
      <EdgeVeil bar="tabBar" color={canvas} testID="profile-tab-veil" />
    </View>
  );
}

/** How often the scroll tells where it is: once a frame, enough to switch the status bar. */
const SCROLL_EVENT_THROTTLE_MS = 16;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, paddingBottom: spacing.xl },
  flow: {
    paddingHorizontal: layout.screenMargin,
    marginTop: -profileShapes.portraitOverlap,
    rowGap: spacing.none,
  },
  centered: { alignItems: 'center', paddingVertical: spacing.lg },
  message: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md },
  firstWords: { marginTop: spacing.s1 },
  firstCanal: { marginTop: profileShapes.firstCanalTop },
  firstButton: { marginTop: profileShapes.firstButtonTop },
  showLevel: { marginTop: profileShapes.showLevelTop },
});
