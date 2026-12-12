import type { ReactNode, Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View, type HostInstance } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import type { LocalDate } from '@/domain/shared/local-date';
import { AppText, Icon, Pill, layout, pieceSizes, spacing, type TextColorRole } from '@/ui';

import { HOME_MOTION, HOME_SYMBOLS } from './config';
import { formatHeaderDate } from './format-date';
import type { HomeStreak } from './home-title';

export interface HomeHeaderProps {
  today: LocalDate;
  /** The title on the screen: VoiceOver's focus goes there after the entrance (D149). */
  titleRef?: Ref<HostInstance>;
  /**
   * The line above the title in place of the date, v3: what the sky is doing near sunrise and
   * sunset ("Le soleil se couche dans 36 min"), or how long the garden has been without water.
   */
  line?: string | null;
  /** The line says a drought (« 3 jours sans eau »): it takes the thirst's ink (rendu 4.7). */
  isDroughtLine?: boolean;
  /** The pill beside the date: « 26 jours de suite » (from two), « Premier jour », or none. */
  streak: HomeStreak;
  /** The title: what grows (D90). Absent: « Ton jardin ». */
  title?: string;
  /** Under the title: « Hizb 25 : 3 pages sur 10 » (D90). Absent: nothing. */
  subtitle?: string | null;
  /**
   * Over the home garden's sky (maquette-wow): the streak on glass, the date in the title's colour
   * (`dateLabel` was made for the peach gradient). Absent: the gradient layouts (dead, complete).
   */
  glass?: { readonly appearance: 'light' | 'dark'; readonly veil: number };
  /** Reduce Motion: the subtitle changes without its fade (motion.md › Make motion optional). */
  isMotionReduced?: boolean;
  /**
   * Test builds only: a long-press on the date opens the preview of the garden's states. Absent
   * in a published build, where the date is plain text.
   */
  datePreview?: { readonly onOpen: () => void; readonly hint: string };
  /**
   * A story told by the home (D150): its own line in place of the date, and its own piece at the
   * end of that line in place of the streak (« Passer »). The title then changes in a fade.
   */
  story?: { readonly line: ReactNode; readonly trailing: ReactNode };
}

/**
 * The top of the home screen (award redesign, planche-02, D90): the day and, on its line at the
 * end, the streak on glass; then the serif title that says what grows, « Un oranger pousse », and
 * where the reading stands, « Hizb 25 : 3 pages sur 10 ». The mockup's order: the day, then what
 * grows, its numbers last (layout.md › Visual hierarchy: what matters most at the top). The title
 * is the screen's heading for VoiceOver (voiceover.md › Navigation). At large text sizes the date
 * row wraps: the pill goes under the date rather than squeeze it (typography.md › Supporting
 * Dynamic Type: a stacked layout at large sizes). When a page is counted, the line under the title
 * changes in a 0.2-second fade (planche-02, « la goutte rentre au jardin »).
 */
export function HomeHeader({
  today,
  line = null,
  isDroughtLine = false,
  streak,
  title,
  subtitle = null,
  glass,
  isMotionReduced = false,
  datePreview,
  titleRef,
  story,
}: HomeHeaderProps) {
  const { t, i18n } = useTranslation('home');
  const lineColor: TextColorRole = isDroughtLine
    ? 'thirst'
    : glass === undefined
      ? 'dateLabel'
      : 'heading';
  const dateText = (
    <AppText variant="subhead" emphasized color={lineColor} testID="home-sky-line">
      {line ?? formatHeaderDate(today, i18n.language)}
    </AppText>
  );
  return (
    <View style={styles.header}>
      <View style={styles.dateRow}>
        <View style={styles.date}>
          {story !== undefined ? (
            story.line
          ) : datePreview === undefined ? (
            dateText
          ) : (
            <Pressable
              onLongPress={datePreview.onOpen}
              accessibilityRole="text"
              accessibilityHint={datePreview.hint}
              hitSlop={spacing.sm}
              testID="home-date"
            >
              {dateText}
            </Pressable>
          )}
        </View>
        {story !== undefined ? story.trailing : null}
        {streak === null || story !== undefined ? null : (
          <StreakPill streak={streak} glass={glass} />
        )}
      </View>
      {story !== undefined && title === undefined ? null : (
        <Animated.View
          key={story === undefined ? 'title' : title}
          entering={
            story === undefined || isMotionReduced
              ? undefined
              : FadeIn.duration(HOME_MOTION.wordsMs)
          }
        >
          <AppText
            ref={titleRef}
            variant="largeTitle"
            color="heading"
            style={styles.title}
            accessibilityRole={story === undefined ? undefined : 'header'}
            testID="home-title"
          >
            {title ?? t('title')}
          </AppText>
        </Animated.View>
      )}
      {subtitle === null ? null : (
        <Animated.View
          key={subtitle}
          entering={isMotionReduced ? undefined : FadeIn.duration(HOME_MOTION.wordsMs)}
        >
          <AppText variant="subhead" color="heading" testID="home-subtitle">
            {subtitle}
          </AppText>
        </Animated.View>
      )}
    </View>
  );
}

/**
 * The streak named in full, « 26 jours de suite », or « Premier jour » on day one, all day
 * (planche-02: never « 0 jour de suite », and, D112, never « 1 jour de suite »). On the sky it is
 * written beside the date, with its sign of water, and nothing under it (maquette « accueil v2 »,
 * D142: the glass capsule of D88 looked like a button and was not one — liquid-glass.md › Where
 * the material belongs: glass is for what acts or floats, not for what is said). On a gradient
 * (a dead garden, a finished khatma), the app's pill.
 */
function StreakPill({
  streak,
  glass,
}: {
  streak: NonNullable<HomeStreak>;
  glass: HomeHeaderProps['glass'];
}) {
  const { t } = useTranslation('home');
  const isFirst = streak.kind === 'firstDay';
  const days = isFirst ? 0 : streak.days;
  const shown = isFirst ? t('firstDay') : t('streakPill', { count: days });
  // VoiceOver says what the days count: « 26 jours d’arrosage de suite » (voiceover.md › Labels).
  const spoken = isFirst ? t('firstDay') : t('streak', { count: days });
  // The sign of water is lit once a page has watered the garden; « Premier jour » alone, before
  // the first page, has it unlit (owner's decision of 5 December 2026, D112).
  const symbolColor = (isFirst ? streak.isLit : days > 0) ? 'water' : 'muted';
  if (glass === undefined) {
    return (
      <Pill
        symbol={HOME_SYMBOLS.streak}
        symbolColor={symbolColor}
        label={shown}
        accessibilityLabel={spoken}
        testID="home-streak"
      />
    );
  }
  // Said, not pressed: the words take the title's ink on the sky, the sign of water before them.
  // One element for VoiceOver, which reads it once (voiceover.md › Labels).
  return (
    <View style={styles.streakRow} accessible accessibilityLabel={spoken} testID="home-streak">
      <Icon symbol={HOME_SYMBOLS.streak} textStyle="footnote" color={symbolColor} />
      <AppText variant="footnote" emphasized color="heading" testID="home-streak-text">
        {shown}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: layout.screenMargin, paddingTop: layout.controlGap },
  // The date and the pill on one line; at large text the pill wraps under the date. A row that
  // may wrap lays its lines at its top: `alignContent` centres them, so the date alone keeps the
  // place it has beside the pill (D122).
  dateRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    alignContent: 'center',
    columnGap: spacing.md,
    minHeight: layout.touchTarget,
  },
  date: { flexGrow: 1, flexShrink: 1 },
  title: { marginTop: spacing.xs },
  // The row keeps the height of the date's own row, so the line of the day never shifts.
  streakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: spacing.sm,
    minHeight: pieceSizes.streakPill,
  },
});
