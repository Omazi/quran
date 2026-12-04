import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { PAGE_COUNT } from '@/domain/quran';
import type { StatsPeriod } from '@/domain/stats';
import { useGenderedTranslation } from '@/features/gender';
import {
  ActionButton,
  AppText,
  BarChart,
  Card,
  Icon,
  IconTile,
  ProgressIndicator,
  ProgressRing,
  SectionHeader,
  SegmentedChoice,
  layout,
  spacing,
  stateOpacity,
  useColors,
  type BarChartBar,
} from '@/ui';

import { PROFILE_STACK_FROM_SCALE, PROFILE_SYMBOLS } from './config';
import {
  formatDayLong,
  formatDayMedium,
  formatDayOfMonth,
  formatDuration,
  formatMonthLong,
  formatMonthName,
  formatMonthNarrow,
  formatDayShort,
  formatNumber,
  formatWeekdayLong,
  formatWeekdayNarrow,
  SECONDS_PER_MINUTE,
} from './format';
import {
  STATS_METRICS,
  STATS_PERIODS,
  type ChartBar,
  type KhatmaSummary,
  type ProfileStats,
  type StatsChart,
  type StatsMetric,
} from './stats-model';
import type { ProfileStatsActions, ProfileStatsModel } from './use-profile-stats';

/** In a month of days, the days that carry a label: a week apart, from the first. */
const MONTH_TICK_EVERY_DAYS = 7;

export interface StatsSectionsProps {
  model: ProfileStatsModel;
  actions: ProfileStatsActions;
  /** The next step of a blank profile: opens the reader. */
  onRead: () => void;
  /** Where the reader opens, and whether anything was read: « Commencer page 1 » or « Reprendre ». */
  resume: { readonly page: number; readonly hasStarted: boolean };
}

/**
 * The statistics of the profile, the signature of the tab after the garden (docs/specs/stats.md,
 * section 3), in the visual language of the validated mockups (white cards on the warm canvas).
 *
 * One card, "Le sélecteur" of the wireframes: the period (the system's segmented control,
 * segmented-controls.md › Mobile), then the figure the person follows written large with the
 * sentence that says what matters (charts.md › Descriptive content), the chart of that figure,
 * and the list of every figure of the period, which is also the choice of what the chart follows
 * (charting-data.md › Maintain continuity among multiple charts that use the same data). Every
 * value is on screen without a touch (charts.md › Best practices). Then each khatma, as the
 * garden it grows.
 */
export function StatsSections({ model, actions, onRead, resume }: StatsSectionsProps) {
  const { t } = useGenderedTranslation('profile');
  const { t: tHome } = useGenderedTranslation('home');
  if (model.status === 'loading') {
    return (
      <Card tone="raised">
        <View style={styles.centered}>
          <ProgressIndicator accessibilityLabel={t('loading')} testID="profile-stats-loading" />
        </View>
      </Card>
    );
  }
  if (model.status === 'failed') {
    return (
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
    );
  }
  const { stats, period, metric, dailyGoalPages } = model;
  if (!stats.hasAnything) {
    // A blank screen gives its next step, with a button to take it (writing.md › Provide clear
    // next steps on any blank screens). Same action and same name as on the home screen
    // (brand-spec, section 3, Voix): « Commencer page 1 », or « Reprendre page N » if the reader was
    // opened already; it opens the reader where the person resumes.
    return (
      <Card tone="raised" testID="profile-stats-empty">
        <View style={styles.message}>
          <AppText variant="headline" align="center">
            {t('empty.title')}
          </AppText>
          <AppText color="muted" align="center">
            {t('empty.description')}
          </AppText>
        </View>
        <ActionButton
          label={tHome(resume.hasStarted ? 'actions.resume' : 'actions.start', {
            page: resume.page,
          })}
          symbol={PROFILE_SYMBOLS.drop}
          onPress={onRead}
          testID="profile-read"
        />
      </Card>
    );
  }
  // On the paper, no card (ui-award `profile.jpg`): the period, one large figure with its days
  // in columns of water beside it, the four other figures in a row, then their notes.
  return (
    <>
      <View style={styles.stats} testID="profile-stats">
        <SegmentedChoice<StatsPeriod>
          label={t('periods.label')}
          options={STATS_PERIODS.map((value) => ({ value, label: t(`periods.${value}`) }))}
          value={period}
          onChange={actions.selectPeriod}
          testID="profile-period"
        />
        <Hero stats={stats} period={period} metric={metric} />
        <Figures stats={stats} metric={metric} onSelect={actions.selectMetric} />
        <View style={styles.notes}>
          <AppText variant="footnote" color="muted" testID="profile-hasanat-note">
            {t('hasanat.note')}
          </AppText>
        </View>
      </View>
      <Khatmas khatmas={stats.khatmas} dailyGoalPages={dailyGoalPages} />
    </>
  );
}

/** A value of a figure, as written and as VoiceOver says it. */
function useMetricValue() {
  const { t, i18n } = useTranslation('profile');
  const number = (value: number) => formatNumber(value, i18n.language);
  return {
    /** As written in the chart and its summary: no sign of estimate there. */
    plain: (metric: StatsMetric, value: number) =>
      metric === 'readingTime' ? formatDuration(value, t) : number(value),
    /** As written as a figure: the hasanat carry the sign of an estimate. */
    written: (metric: StatsMetric, value: number) => {
      if (metric === 'readingTime') return formatDuration(value, t);
      if (metric === 'hasanat' && value > 0) return t('hasanat.value', { value: number(value) });
      return number(value);
    },
    /**
     * As written in the row of four (audit-az 57, D108): the reading time in whole minutes under
     * « Minutes », so its value has one line like the three others.
     */
    inRow: (metric: StatsMetric, value: number) => {
      if (metric !== 'readingTime') return number(value);
      if (value > 0 && value < SECONDS_PER_MINUTE) return t('figures.lessThanOneMinute');
      return number(Math.floor(value / SECONDS_PER_MINUTE));
    },
    spoken: (metric: StatsMetric, value: number) => {
      if (metric === 'readingTime') return formatDuration(value, t, true);
      if (metric === 'hasanat' && value > 0) {
        return t('figures.hasanatSpoken', { value: number(value) });
      }
      return number(value);
    },
  };
}

/** The value of each figure in the period. Reading time is in seconds. */
function valueOf(stats: ProfileStats, metric: StatsMetric): number {
  switch (metric) {
    case 'hasanat':
      return stats.counts.hasanatEstimate;
    case 'verses':
      return stats.counts.verses;
    case 'words':
      return stats.counts.words;
    case 'pages':
      return stats.counts.pages;
    case 'readingTime':
      return stats.time.reader;
  }
}

function dateOf(chart: StatsChart, bar: ChartBar, language: string): string {
  return chart.unit === 'month'
    ? formatMonthLong(bar.start, language)
    : formatDayLong(bar.start, language);
}

/**
 * The best slot as written beside the figure, as short as the chart lets it be read: the weekday
 * in a week (« lundi »), the day and month in a month (« 23 nov. »), the month in the whole
 * history (« novembre »). VoiceOver hears the whole date (`dateOf`).
 */
function shortDateOf(chart: StatsChart, bar: ChartBar, language: string): string {
  if (chart.unit === 'month') return formatMonthName(bar.start, language);
  return chart.bars.length <= 7
    ? formatWeekdayLong(bar.start, language)
    : formatDayShort(bar.start, language);
}

/**
 * The figure followed, written large in the serif of the titles (ui-award `profile.jpg`: one
 * strong figure per screen), what it is and over which period; beside it, at the trailing end, the
 * chart's main message, « Meilleur jour / lundi, 54 420 » (charts.md › Descriptive content;
 * charting-data.md › Aid comprehension by adding descriptive text; audit-az `05-profil.jpg`, D108);
 * under them, its days as columns of water across the whole width (charts.md › Best practices:
 * maximize the width of the plot area). The name and the value are read as one element, the best
 * day as another, with its whole date. At the largest text sizes the best day goes under the
 * figure rather than squeeze it (layout.md › Adaptability).
 */
function Hero({
  stats,
  period,
  metric,
}: {
  stats: ProfileStats;
  period: StatsPeriod;
  metric: StatsMetric;
}) {
  const { t, i18n } = useTranslation('profile');
  const { fontScale } = useWindowDimensions();
  const value = useMetricValue();
  const caption = t(`hero.caption.${metric}.${period}`);
  const amount = valueOf(stats, metric);
  const { chart } = stats;
  const isStacked = fontScale >= PROFILE_STACK_FROM_SCALE;
  const { best } = chart;
  return (
    <View style={styles.hero} testID="profile-hero">
      <View style={[styles.heroRow, isStacked && styles.heroStacked]} testID="profile-hero-row">
        <View
          accessible
          accessibilityLabel={`${caption}, ${value.spoken(metric, amount)}`}
          style={isStacked ? null : styles.heroFigure}
        >
          <AppText
            variant="display"
            color="heading"
            accessibilityRole="text"
            numberOfLines={1}
            adjustsFontSizeToFit
            testID="profile-hero-value"
          >
            {value.written(metric, amount)}
          </AppText>
          <AppText variant="subhead" color="muted">
            {caption}
          </AppText>
        </View>
        {best === null ? null : (
          <View
            accessible
            accessibilityLabel={t(chart.unit === 'month' ? 'chart.bestMonth' : 'chart.bestDay', {
              date: dateOf(chart, best, i18n.language),
              value: value.plain(metric, best.value),
            })}
            style={isStacked ? styles.bestStacked : styles.best}
            testID="profile-chart-summary"
          >
            <AppText variant="footnote" color="ink3" align={isStacked ? 'start' : 'end'}>
              {t(chart.unit === 'month' ? 'best.month' : 'best.day')}
            </AppText>
            <AppText
              variant="subheadEmphasized"
              color="ink"
              align={isStacked ? 'start' : 'end'}
              testID="profile-best-value"
            >
              {t('best.value', {
                date: shortDateOf(chart, best, i18n.language),
                value: value.plain(metric, best.value),
              })}
            </AppText>
          </View>
        )}
      </View>
      {best === null ? (
        <AppText variant="footnote" color="muted" testID="profile-chart-summary">
          {t('chart.nothingYet')}
        </AppText>
      ) : null}
      <Chart chart={chart} metric={metric} />
    </View>
  );
}

function tickLabel(chart: StatsChart, bar: ChartBar, index: number, language: string) {
  if (chart.unit === 'month') return formatMonthNarrow(bar.start, language);
  if (chart.bars.length <= 7) return formatWeekdayNarrow(bar.start, language);
  return index % MONTH_TICK_EVERY_DAYS === 0 ? formatDayOfMonth(bar.start, language) : undefined;
}

/**
 * The evolution of the figure followed, day by day (or month by month for the whole history), as
 * columns of water (ui-award `profile.jpg`, direction › « le fil d'eau, partout »: the water is
 * what was read). Each column is read by VoiceOver with its date and its value in words
 * (charts.md › Enhancing the accessibility of a chart); the total is written large beside it.
 */
function Chart({ chart, metric }: { chart: StatsChart; metric: StatsMetric }) {
  const { t, i18n } = useTranslation('profile');
  const language = i18n.language;
  const value = useMetricValue();
  const metricName = t(`chart.metrics.${metric}`);
  const bars: BarChartBar[] = chart.bars.map((bar, index) => ({
    key: bar.start,
    // Reading time is drawn in minutes, so the axis reads in round minutes.
    value: metric === 'readingTime' ? bar.value / SECONDS_PER_MINUTE : bar.value,
    tickLabel: tickLabel(chart, bar, index, language),
    isCurrent: bar.isCurrent,
    isFuture: bar.isFuture,
    isBest: chart.best !== null && bar.start === chart.best.start,
    accessibilityLabel: t('chart.bar', {
      date: dateOf(chart, bar, language),
      metric: metricName,
      value: value.spoken(metric, bar.value),
    }),
  }));
  return (
    <View>
      <BarChart
        bars={bars}
        appearance="columns"
        formatValue={(axisValue) =>
          value.plain(metric, metric === 'readingTime' ? axisValue * SECONDS_PER_MINUTE : axisValue)
        }
        testID="profile-chart"
      />
    </View>
  );
}

/**
 * The four other figures of the period in one row, each its value in the serif of the titles and
 * its name under it (ui-award `profile.jpg`: « Quatre chiffres nommés »), parted by hairlines. A
 * figure is a button: touched, it becomes the large one and the columns follow it, and the one it
 * replaces takes its place in the row (charting-data.md › Maintain continuity among multiple charts
 * that use the same data). 44 points at least, a press state (buttons.md › Best practices); at the
 * largest text sizes the row wraps in two lines of two rather than cut a value.
 */
function Figures({
  stats,
  metric,
  onSelect,
}: {
  stats: ProfileStats;
  metric: StatsMetric;
  onSelect: (metric: StatsMetric) => void;
}) {
  const { t } = useTranslation('profile');
  const colors = useColors();
  const value = useMetricValue();
  const { fontScale } = useWindowDimensions();
  const isWrapped = fontScale >= PROFILE_STACK_FROM_SCALE;
  const others = STATS_METRICS.filter((option) => option !== metric);
  return (
    <View style={[styles.figures, { borderColor: colors.hairline }]} testID="profile-figures">
      {others.map((option, index) => {
        const name = t(`chart.metrics.${option}`);
        const amount = valueOf(stats, option);
        return (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityLabel={t('figures.choice', { name, value: value.spoken(option, amount) })}
            accessibilityHint={t('figures.hint')}
            onPress={() => onSelect(option)}
            testID={`profile-figure-${option}`}
            style={({ pressed }) => [
              styles.figure,
              isWrapped ? styles.figureWrapped : null,
              index > 0 && !isWrapped
                ? { borderStartWidth: StyleSheet.hairlineWidth, borderColor: colors.hairline }
                : null,
              pressed && styles.pressed,
            ]}
          >
            <AppText variant="title2" color="heading" align="center" numberOfLines={1}>
              {value.inRow(option, amount)}
            </AppText>
            <AppText variant="footnote" color="muted" align="center">
              {option === 'readingTime' ? t('figures.minutes') : name}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Each khatma told as the garden it grows (D23: each khatma completed opens the next level and
 * its garden), the one in progress first with how far it has grown and when it would end at the
 * pace of the daily goal (owner's decision, 25 November 2026; the estimate the home screen gave),
 * the pace said under the card. The source of the hasanat is said once, in the card above.
 */
function Khatmas({
  khatmas,
  dailyGoalPages,
}: {
  khatmas: readonly KhatmaSummary[];
  dailyGoalPages: number;
}) {
  const { t, i18n } = useTranslation('profile');
  if (khatmas.length === 0) return null;
  const number = (value: number) => formatNumber(value, i18n.language);
  const hasEstimate = khatmas.some((khatma) => khatma.estimatedFinishDate !== null);
  return (
    <View style={styles.group}>
      <SectionHeader title={t('khatmas.title')} />
      <Card tone="raised">
        <View style={styles.khatmas}>
          {khatmas.map((khatma) => {
            const title = khatma.isComplete
              ? t('khatmas.complete', {
                  number: khatma.khatm,
                  date: formatDayMedium(khatma.lastDate, i18n.language),
                })
              : khatma.estimatedFinishDate === null
                ? t('khatmas.inProgress', { number: khatma.khatm })
                : t('khatmas.inProgressUntil', {
                    number: khatma.khatm,
                    date: formatDayMedium(khatma.estimatedFinishDate, i18n.language),
                  });
            const detail = t('khatmas.detail', {
              number: khatma.khatm,
              pages: number(khatma.counts.pages),
              verses: number(khatma.counts.verses),
              words: number(khatma.counts.words),
              hasanat: number(khatma.counts.hasanatEstimate),
            });
            return (
              <View
                key={khatma.khatm}
                accessible
                accessibilityLabel={`${title}, ${detail}`}
                style={styles.khatma}
                testID={`profile-khatma-${khatma.khatm}`}
              >
                {khatma.isComplete ? (
                  <IconTile symbol={PROFILE_SYMBOLS.completed} tone="growth" size="medium" />
                ) : (
                  <ProgressRing
                    progress={Math.min(1, khatma.counts.pages / PAGE_COUNT)}
                    size="small"
                    tone="growth"
                    accessibilityLabel={title}
                    accessibilityValue={detail}
                  >
                    <Icon symbol={PROFILE_SYMBOLS.leaf} textStyle="footnote" color="actionTint" />
                  </ProgressRing>
                )}
                <View style={styles.khatmaWords}>
                  <AppText variant="calloutEmphasized">{title}</AppText>
                  <AppText variant="footnote" color="muted">
                    {detail}
                  </AppText>
                </View>
              </View>
            );
          })}
        </View>
      </Card>
      {hasEstimate ? (
        <AppText variant="footnote" color="muted" style={styles.groupNote}>
          {t('khatmas.pace', { count: dailyGoalPages })}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  centered: { alignItems: 'center', paddingVertical: spacing.lg },
  message: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md },
  stats: { rowGap: spacing.lg },
  hero: { gap: spacing.sm },
  heroRow: { flexDirection: 'row', alignItems: 'flex-end', columnGap: spacing.md },
  heroStacked: { flexDirection: 'column', alignItems: 'stretch', rowGap: spacing.md },
  heroFigure: { flexShrink: 1, flexGrow: 1 },
  // The best day at the trailing end, on the line of the caption.
  best: { flexShrink: 0, alignItems: 'flex-end', paddingBottom: spacing.xs / 2 },
  bestStacked: { alignItems: 'flex-start' },
  figures: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: spacing.md,
  },
  // From the top, so the four values share a line whatever their names (audit-az 57).
  figure: {
    flex: 1,
    minHeight: layout.touchTarget,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: spacing.xs,
  },
  figureWrapped: { flexBasis: '50%', paddingVertical: spacing.sm },
  pressed: { opacity: stateOpacity.pressed },
  notes: { gap: spacing.sm },
  group: { rowGap: spacing.sm },
  groupNote: { paddingHorizontal: spacing.xs },
  khatmas: { rowGap: spacing.md },
  khatma: { flexDirection: 'row', alignItems: 'center', columnGap: layout.controlGap },
  khatmaWords: { flex: 1, rowGap: spacing.none },
});
