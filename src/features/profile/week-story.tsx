import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import type { GardenArrival } from '@/domain/period-growth';
import type { StatsPeriod } from '@/domain/stats';
import { deviceWritingDirection, isLaidOutFor } from '@/features/settings';
import { isSupportedLanguage } from '@/i18n';
import {
  AppText,
  layout,
  MenuPicker,
  profileColors,
  profileShapes,
  radius,
  spacing,
  useAppearance,
  useColorValues,
  WaterCanal,
  type CanalSlot,
} from '@/ui';

import { PROFILE_STACK_FROM_SCALE } from './config';
import {
  formatDayLong,
  formatDayOfMonth,
  formatDayShort,
  formatMonthLong,
  formatMonthName,
  formatMonthNarrow,
  formatNumber,
  formatWeekdayLong,
  formatWeekdayNarrow,
  SECONDS_PER_MINUTE,
} from './format';
import {
  dayLine,
  joinedTexts,
  newThingsSentence,
  type ProfileWords,
  type SentencePart,
} from './new-things';
import { STATS_PERIODS, type ChartBar, type ProfileStats, type StatsChart } from './stats-model';

/** In a month of days, the days that carry their number under the canal: a week apart. */
const MONTH_TICK_EVERY_DAYS = 7;
/** A week or the seven days of « Aujourd'hui »: each day has its letter and its pages. */
const DAYS_WITH_LETTERS = 7;

/** The arrivals of one slab of the canal. */
export function arrivalsOf(bar: ChartBar, arrivals: readonly GardenArrival[]): GardenArrival[] {
  return arrivals.filter((arrival) => arrival.date >= bar.start && arrival.date <= bar.end);
}

function capitalized(text: string, language: string): string {
  return text.charAt(0).toLocaleUpperCase(language) + text.slice(1);
}

/** The slabs of the canal: a letter and the pages under each day, a number a week in a month. */
export function canalSlotsOf(
  chart: StatsChart,
  language: string,
  showsPages: boolean,
): CanalSlot[] {
  return chart.bars.map((bar, index) => {
    let caption: string | undefined;
    if (chart.unit === 'month') caption = formatMonthNarrow(bar.start, language);
    else if (chart.bars.length <= DAYS_WITH_LETTERS)
      caption = formatWeekdayNarrow(bar.start, language);
    else if (index % MONTH_TICK_EVERY_DAYS === 0) caption = formatDayOfMonth(bar.start, language);
    const hasValue = showsPages && !bar.isFuture && chart.bars.length <= DAYS_WITH_LETTERS + 5;
    return {
      key: bar.start,
      pages: bar.pages,
      isFuture: bar.isFuture,
      caption,
      value: hasValue ? formatNumber(bar.pages, language) : undefined,
    };
  });
}

/** The words of a slab: « Mardi 24 novembre », or « Novembre 2026 » for a month. */
export function slabDate(chart: StatsChart, bar: ChartBar, language: string): string | undefined {
  return chart.unit === 'month'
    ? capitalized(formatMonthLong(bar.start, language), language)
    : undefined;
}

/** What VoiceOver says of a slab: its day, its pages, its hasanat, what arrived. */
export function canalValueOf(
  chart: StatsChart,
  bar: ChartBar,
  arrivals: readonly GardenArrival[],
  language: string,
  date: string,
  { profile: t }: ProfileWords,
): string {
  const value =
    bar.pages === 0
      ? t('canal.noReading', { date })
      : t('canal.value', {
          date,
          pages: t('scrub.pages', { count: bar.pages }),
          hasanat: formatNumber(bar.hasanat, language),
        });
  if (arrivals.length === 0) return value;
  const arrived = joinedTexts(
    arrivals.map((arrival) => t(`newThings.arrived.${arrival.element.kind}`)),
    t,
  );
  return t('canal.withArrivals', { value, arrived });
}

// --- The sentence ----------------------------------------------------------------------------

/** A stretch of the sentence that never breaks inside: words glued to their punctuation. */
interface Unit {
  readonly key: string;
  readonly parts: SentencePart[];
}

/**
 * The sentence cut where it may break (at a space), so that each name can be a button of its own
 * on a line of words: a name and the punctuation that touches it stay together, the « و » with
 * its Arabic name.
 *
 * The spaces themselves are not kept: the row's gap separates two groups (`wordSpace`). A space
 * that ends a text is not counted by the iPhone when the text is written from right to left: the
 * Arabic sentence had lost every space after a comma (simulator, 8 December 2026).
 */
function unitsOf(parts: readonly SentencePart[]): Unit[] {
  const units: Unit[] = [];
  let current: SentencePart[] = [];
  const close = () => {
    if (current.length > 0) units.push({ key: `unit-${units.length}`, parts: current });
    current = [];
  };
  for (const part of parts) {
    if (part.elementId !== undefined) {
      current.push(part);
      continue;
    }
    for (const piece of part.text.split(/(\s+)/)) {
      if (piece === '') continue;
      if (/^\s+$/.test(piece)) close();
      else current.push({ ...part, text: piece });
    }
  }
  close();
  return units;
}

function NewThings({
  parts,
  period,
  focus,
  onFocus,
  words,
}: {
  parts: readonly SentencePart[];
  period: StatsPeriod;
  focus: string | null;
  onFocus: (elementId: string | null) => void;
  words: ProfileWords;
}) {
  const { i18n } = useTranslation('profile');
  const { profile: t } = words;
  const values = useColorValues();
  const appearance = useAppearance();
  // The space between two words grows with the text (typography.md › Support Dynamic Type).
  const { fontScale } = useWindowDimensions();
  const wordGap = { columnGap: profileShapes.wordSpace * fontScale };
  const dayOf = (arrival: GardenArrival) =>
    period === 'today' || period === 'week'
      ? formatWeekdayLong(arrival.date, i18n.language)
      : t('scrub.onDay', { date: formatDayShort(arrival.date, i18n.language) });
  const hasNames = parts.some((part) => part.elementId !== undefined);
  // The words follow the language's direction, whatever the layout's: an Arabic sentence in an
  // interface still laid out left to right (the language switched without a restart, the web)
  // keeps its words from right to left (right-to-left.md › Align a paragraph based on its language).
  // Asked where the interface's direction is decided (settings/writing-direction), the one place
  // that knows how each language is written.
  const language = i18n.language;
  const isLaidOut =
    !isSupportedLanguage(language) || isLaidOutFor(language, deviceWritingDirection);
  const along = isLaidOut ? styles.along : styles.against;
  if (!hasNames) {
    return (
      <AppText variant="subhead" color="ink2" testID="profile-new-things">
        {parts.map((part) => part.text).join('')}
      </AppText>
    );
  }
  return (
    <View style={[styles.sentence, along, wordGap]} testID="profile-new-things">
      {unitsOf(parts).map((unit) => (
        <View key={unit.key} style={[styles.unit, along]}>
          {unit.parts.map((part, index) => {
            const key = `${unit.key}-${index}`;
            if (part.elementId === undefined || part.arrival === undefined) {
              return (
                <AppText
                  key={key}
                  variant={part.isLead === true ? 'subheadEmphasized' : 'subhead'}
                  color={part.isLead === true ? 'ink' : 'ink2'}
                >
                  {part.text}
                </AppText>
              );
            }
            const elementId = part.elementId;
            const isLit = focus === elementId;
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={t(`newThings.wordLabel.${part.arrival.element.kind}`, {
                  day: dayOf(part.arrival),
                })}
                accessibilityState={{ selected: isLit }}
                // The element lit while the finger rests on its name (D134, « le geste »).
                onPressIn={() => onFocus(elementId)}
                onPressOut={() => onFocus(null)}
                // VoiceOver: a double tap lights it until another name is chosen.
                onAccessibilityTap={() => onFocus(isLit ? null : elementId)}
                hitSlop={spacing.sm}
                style={[
                  styles.word,
                  isLit && { backgroundColor: profileColors.wordWash[appearance] },
                ]}
                testID={`profile-word-${elementId}`}
              >
                <AppText
                  variant="subhead"
                  color="ink"
                  style={[styles.underlined, { textDecorationColor: values.goldLine }]}
                >
                  {part.text}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

// --- The story -------------------------------------------------------------------------------

export interface HeldDay {
  readonly index: number;
  readonly bar: ChartBar;
  readonly arrivals: readonly GardenArrival[];
}

export interface WeekStoryProps {
  readonly stats: ProfileStats;
  readonly period: StatsPeriod;
  readonly onSelectPeriod: (period: StatsPeriod) => void;
  readonly held: HeldDay | null;
  readonly onHold: (index: number | null) => void;
  readonly focus: string | null;
  readonly onFocus: (elementId: string | null) => void;
  readonly words: ProfileWords;
}

/**
 * The period told (D134, « La semaine au jardin »): its name in a pop-up button under the garden
 * (pop-up-buttons.md › Best practices: mutually exclusive options, the current one shown); the
 * sentence of what it grew, each name a button that lights its element; the canal of its days; the
 * line of the day under the finger; the hasanat in gold with « ≈ » and the best day on the same
 * baseline (charts.md › Summarize the main message); the four facts as plain facts; the source of
 * the estimate, word for word (D37), with its gold rule.
 */
export function WeekStory({
  stats,
  period,
  onSelectPeriod,
  held,
  onHold,
  focus,
  onFocus,
  words,
}: WeekStoryProps) {
  const { i18n } = useTranslation('profile');
  const { profile: t } = words;
  const language = i18n.language;
  const { width, fontScale } = useWindowDimensions();
  const values = useColorValues();
  const isStacked = fontScale >= PROFILE_STACK_FROM_SCALE;
  const { chart, counts, time } = stats;
  const parts = newThingsSentence(stats.growth, words);
  const todayIndex = chart.bars.findIndex((bar) => bar.isCurrent);
  const bestIndex = chart.best === null ? -1 : chart.bars.indexOf(chart.best);
  const said = held ?? (todayIndex < 0 ? null : heldOf(todayIndex));
  function heldOf(index: number): HeldDay | null {
    const bar = chart.bars[index];
    return bar === undefined
      ? null
      : { index, bar, arrivals: arrivalsOf(bar, stats.chartArrivals) };
  }
  const dateOf = (bar: ChartBar) =>
    slabDate(chart, bar, language) ?? capitalized(formatDayLong(bar.start, language), language);

  const amount = held === null ? counts.hasanatEstimate : held.bar.hasanat;
  const written = amount > 0 ? t('hasanat.value', { value: formatNumber(amount, language) }) : '0';
  let caption = t(`hero.caption.hasanat.${period}`);
  if (held !== null) {
    if (chart.unit === 'month') {
      caption = t('hero.monthCaption', { month: formatMonthName(held.bar.start, language) });
    } else if (chart.bars.length <= DAYS_WITH_LETTERS) {
      caption = t('hero.dayCaption', { day: formatWeekdayLong(held.bar.start, language) });
    } else {
      caption = t('hero.dateCaption', { date: formatDayShort(held.bar.start, language) });
    }
  }
  const best = chart.best;
  const isMonths = chart.unit === 'month';
  const shortBest =
    best === null
      ? ''
      : isMonths
        ? formatMonthName(best.start, language)
        : chart.bars.length <= DAYS_WITH_LETTERS
          ? formatWeekdayLong(best.start, language)
          : formatDayShort(best.start, language);
  const minutes =
    time.reader > 0 && time.reader < SECONDS_PER_MINUTE
      ? t('facts.lessThanOneMinute')
      : formatNumber(Math.floor(time.reader / SECONDS_PER_MINUTE), language);
  const facts = [
    { key: 'verses', value: formatNumber(counts.verses, language), count: counts.verses },
    { key: 'words', value: formatNumber(counts.words, language), count: counts.words },
    { key: 'pages', value: formatNumber(counts.pages, language), count: counts.pages },
    {
      key: 'minutes',
      value: minutes,
      count: Math.floor(time.reader / SECONDS_PER_MINUTE),
    },
  ];

  return (
    <View testID="profile-story">
      <MenuPicker<StatsPeriod>
        label={t('periods.label')}
        options={STATS_PERIODS.map((value) => ({ value, label: t(`periods.${value}`) }))}
        value={period}
        onChange={onSelectPeriod}
        testID="profile-period"
      />
      {parts === null ? null : (
        <NewThings parts={parts} period={period} focus={focus} onFocus={onFocus} words={words} />
      )}
      <View style={styles.canal}>
        <WaterCanal
          slots={canalSlotsOf(chart, language, true)}
          width={width - 2 * layout.screenMargin}
          todayIndex={todayIndex < 0 ? null : todayIndex}
          bestIndex={bestIndex < 0 ? null : bestIndex}
          selectedIndex={held?.index ?? null}
          onSelect={onHold}
          accessibilityLabel={t(isMonths ? 'canal.labelMonths' : 'canal.label')}
          accessibilityValue={
            said === null
              ? ''
              : canalValueOf(chart, said.bar, said.arrivals, language, dateOf(said.bar), words)
          }
          accessibilityHint={t('canal.hint')}
          testID="profile-canal"
        />
      </View>
      {held === null ? null : (
        <AppText variant="headline" color="ink" style={styles.dayLine} testID="profile-day-line">
          {dayLineText(held, chart, language, words)}
        </AppText>
      )}
      <View
        style={[styles.sum, isStacked && styles.sumStacked, { borderColor: values.hairlineStrong }]}
      >
        <View style={styles.amount}>
          <AppText
            variant="title1"
            color="goldInk"
            numberOfLines={1}
            adjustsFontSizeToFit
            testID="profile-hasanat-value"
          >
            {written}
          </AppText>
          <AppText variant="subhead" color="ink2">
            {caption}
          </AppText>
        </View>
        {held !== null ? null : best === null ? (
          <AppText variant="footnote" color="ink3" style={styles.bestWords}>
            {t('chart.nothingYet')}
          </AppText>
        ) : (
          <View
            accessible
            accessibilityLabel={t(isMonths ? 'chart.bestMonth' : 'chart.bestDay', {
              date: isMonths
                ? formatMonthLong(best.start, language)
                : formatDayLong(best.start, language),
              value: formatNumber(best.hasanat, language),
            })}
            style={isStacked ? null : styles.best}
            testID="profile-best"
          >
            <AppText variant="footnote" color="ink3" align={isStacked ? 'start' : 'end'}>
              {t(isMonths ? 'best.month' : 'best.day')}
            </AppText>
            <AppText variant="subheadEmphasized" color="ink" align={isStacked ? 'start' : 'end'}>
              {t('best.value', { date: shortBest, value: formatNumber(best.hasanat, language) })}
            </AppText>
          </View>
        )}
      </View>
      <View style={styles.facts} testID="profile-facts">
        {facts.map((fact) => (
          <View
            key={fact.key}
            accessible
            style={[styles.fact, { flexBasis: isStacked ? '100%' : '45%' }]}
            testID={`profile-fact-${fact.key}`}
          >
            <AppText variant="title3" color="ink" style={styles.factValue}>
              {fact.value}
            </AppText>
            <AppText variant="subhead" color="ink3">
              {t(`facts.${fact.key}`, { count: fact.count })}
            </AppText>
          </View>
        ))}
      </View>
      <View style={styles.source}>
        <View
          style={[styles.sourceRule, { backgroundColor: values.goldLine }]}
          accessible={false}
        />
        <AppText variant="footnote" color="ink3" testID="profile-hasanat-note">
          {t('hasanat.note')}
        </AppText>
      </View>
    </View>
  );
}

function dayLineText(held: HeldDay, chart: StatsChart, language: string, words: ProfileWords) {
  return dayLine(
    {
      date: held.bar.start,
      label: slabDate(chart, held.bar, language),
      pages: held.bar.pages,
      arrivals: held.arrivals,
    },
    language,
    words,
  );
}

const styles = StyleSheet.create({
  sentence: { flexWrap: 'wrap', marginTop: spacing.xs },
  unit: { alignItems: 'baseline' },
  along: { flexDirection: 'row' },
  against: { flexDirection: 'row-reverse' },
  word: { borderRadius: radius.s },
  underlined: { textDecorationLine: 'underline' },
  canal: { marginTop: profileShapes.canalTop },
  dayLine: { marginTop: profileShapes.dayLineTop },
  sum: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    columnGap: spacing.s3,
    marginTop: profileShapes.sumTop,
    paddingBottom: profileShapes.sumBottom,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sumStacked: { flexDirection: 'column', alignItems: 'flex-start', rowGap: spacing.sm },
  amount: { flexShrink: 1 },
  best: { alignItems: 'flex-end', flexShrink: 0 },
  bestWords: { flexShrink: 1 },
  facts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: profileShapes.factsRowGap,
    columnGap: profileShapes.factsColumnGap,
    marginTop: profileShapes.factsTop,
  },
  fact: {
    flexDirection: 'row',
    alignItems: 'baseline',
    columnGap: spacing.s1,
    flexGrow: 1,
  },
  factValue: { fontVariant: ['tabular-nums', 'lining-nums'] },
  source: { marginTop: profileShapes.sourceTop, paddingStart: profileShapes.sourceInset },
  sourceRule: {
    position: 'absolute',
    start: 0,
    top: spacing.xs - 1,
    bottom: spacing.xs - 1,
    width: profileShapes.sourceRuleWidth,
    opacity: profileShapes.sourceRuleOpacity,
  },
});
