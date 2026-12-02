import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { quranStructure } from '@/data/quran';
import { MEMORIZE_STEPS, openSteps, stepScoresOf, type MemorizeStep } from '@/domain/memorize';
import { useGenderedTranslation } from '@/features/gender';
import {
  ActionButton,
  AppText,
  ArabicDisplayText,
  Icon,
  ProgressThread,
  Screen,
  layout,
  pieceSizes,
  radius,
  spacing,
  stateOpacity,
  useColors,
  useElevation,
  type IconSymbol,
} from '@/ui';

import { MEMORIZE_SCREEN_CONFIG } from './config';
import { StationDot, type StationState } from './parts';
import { useMemorizeProgress } from './progress-store';
import { STEP_COPY } from './steps';

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const BACK: IconSymbol = { ios: 'chevron.backward', android: 'arrow_back' };

/** Where a station's dot sits in its row, from the row's top: the card of the day is padded. */
const DOT_TOP: Readonly<Record<StationState, number>> = {
  done: spacing.s3,
  now: spacing.s4,
  locked: spacing.s3,
};

/** The centre of each station's dot, measured down the trail, once laid out. */
function dotCentres(rows: readonly ({ y: number; state: StationState } | undefined)[]) {
  const half = MEMORIZE_SCREEN_CONFIG.pathDot / 2;
  return rows.map((row) => (row === undefined ? undefined : row.y + DOT_TOP[row.state] + half));
}

/**
 * The path of a surah (ui-award `memorize`, D96): five steps along a thread of water. The steps
 * done are full of water and keep their best score; the step of the day is open, in a card that
 * carries the one button; the next steps wait. A step is done once it reached the pass score
 * (80 %), which opens the next. Done steps can be done again; the closed one right after the
 * step of the day says when it opens, the others what they will be.
 */
export function PathScreen({
  surah,
  onOpenStep,
  onLeave,
}: {
  surah: number;
  onOpenStep: (step: MemorizeStep) => void;
  onLeave: () => void;
}) {
  const { t } = useGenderedTranslation('memorize');
  const { i18n } = useTranslation();
  const colors = useColors();
  const cardShadow = useElevation('card');
  const { progress } = useMemorizeProgress();
  const scores = stepScoresOf(progress, surah);
  const open = openSteps(scores);
  const current = open.at(-1) ?? 'read';
  const currentIndex = MEMORIZE_STEPS.indexOf(current);
  const info = quranStructure.surah(surah);
  const isArabic = i18n.language === 'ar';
  const name = isArabic ? info.nameArabic : info.nameTransliterated;
  const digit = (n: number) =>
    isArabic ? String(n).replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)] ?? d) : String(n);
  const where = t('pick.step', { n: digit(currentIndex + 1), step: t(STEP_COPY[current].name) });

  // The thread runs from the first dot to the last; its water reaches the dot of the day.
  const [rows, setRows] = useState<({ y: number; state: StationState } | undefined)[]>([]);
  const measure = (index: number, state: StationState) => (event: LayoutChangeEvent) => {
    const { y } = event.nativeEvent.layout;
    setRows((known) => {
      if (known[index]?.y === y && known[index]?.state === state) return known;
      const next = [...known];
      next[index] = { y, state };
      return next;
    });
  };
  const centres = dotCentres(rows);
  const first = centres[0];
  const last = centres[MEMORIZE_STEPS.length - 1];
  const reached = centres[currentIndex];
  const length = first !== undefined && last !== undefined ? last - first : 0;
  const drawn =
    length > 0 && first !== undefined && reached !== undefined
      ? Math.min(1, Math.max(0, (reached - first) / length))
      : 0;

  return (
    <Screen background="canvas" scroll testID="memorize-path">
      <View style={styles.nav}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('back')}
          onPress={onLeave}
          testID="memorize-leave"
          style={({ pressed }) => [
            styles.back,
            { backgroundColor: colors.surface, boxShadow: cardShadow },
            pressed && styles.pressed,
          ]}
        >
          <Icon symbol={BACK} textStyle="title3" color="ink" />
        </Pressable>
      </View>
      <View style={styles.head}>
        <View style={styles.titleRow}>
          <AppText variant="largeTitle" color="ink" style={styles.title}>
            {name}
          </AppText>
          {isArabic ? null : <ArabicDisplayText text={info.nameArabic} />}
        </View>
        <AppText variant="subhead" color="inkSecondary">
          {where}
        </AppText>
      </View>
      <View style={styles.trail}>
        <ProgressThread
          orientation="vertical"
          value={{ kind: 'counted', reached: currentIndex, total: MEMORIZE_STEPS.length - 1 }}
          drawnValue={{ kind: 'continuous', progress: drawn }}
          hasNotches={false}
          isGoldWhenComplete={false}
          accessibilityLabel={t('path.thread')}
          accessibilityValue={where}
          testID="memorize-path-thread"
          style={[
            styles.thread,
            {
              top: first ?? 0,
              height: length,
              opacity: length > 0 ? 1 : 0,
            },
          ]}
        />
        {MEMORIZE_STEPS.map((step, index) => {
          const isOpen = open.includes(step);
          const state: StationState = step === current ? 'now' : isOpen ? 'done' : 'locked';
          const score = scores[step];
          const isNextClosed = index === currentIndex + 1;
          const text = isNextClosed ? t('steps.locked') : t(STEP_COPY[step].text);
          const row = (
            <View style={styles.stationText}>
              <View style={styles.nameRow}>
                <AppText
                  variant="headline"
                  color={state === 'locked' ? 'inkSecondary' : 'ink'}
                  style={styles.name}
                >
                  {t(STEP_COPY[step].name)}
                </AppText>
                {state === 'done' && score !== undefined ? (
                  <AppText variant="footnote" emphasized color="water">
                    {t('steps.score', { percent: digit(Math.round(score * 100)) })}
                  </AppText>
                ) : null}
              </View>
              <AppText variant="subhead" color="inkSecondary">
                {text}
              </AppText>
            </View>
          );
          return (
            <View
              key={step}
              onLayout={measure(index, state)}
              style={[styles.station, state === 'now' && styles.stationNow]}
            >
              <View style={[styles.dotColumn, { paddingTop: DOT_TOP[state] }]}>
                <StationDot number={digit(index + 1)} state={state} />
              </View>
              {state === 'now' ? (
                <View
                  style={[styles.card, { backgroundColor: colors.surface, boxShadow: cardShadow }]}
                >
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => onOpenStep(step)}
                    testID={`memorize-step-${step}`}
                    style={({ pressed }) => pressed && styles.pressed}
                  >
                    {row}
                  </Pressable>
                  <ActionButton
                    label={t('pick.continue')}
                    onPress={() => onOpenStep(step)}
                    testID="memorize-path-continue"
                  />
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !isOpen }}
                  accessibilityHint={isOpen ? t('steps.redo') : t('steps.locked')}
                  disabled={!isOpen}
                  onPress={() => onOpenStep(step)}
                  testID={`memorize-step-${step}`}
                  style={({ pressed }) => [styles.plainRow, pressed && styles.pressed]}
                >
                  {row}
                </Pressable>
              )}
            </View>
          );
        })}
      </View>
    </Screen>
  );
}

const DOT_COLUMN = layout.touchTarget;

const styles = StyleSheet.create({
  nav: { paddingHorizontal: layout.screenMargin, paddingTop: spacing.sm },
  back: {
    width: layout.touchTarget,
    height: layout.touchTarget,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  head: {
    paddingHorizontal: layout.screenMargin,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.xs,
  },
  titleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: spacing.md,
  },
  title: { flexShrink: 1 },
  trail: {
    paddingStart: layout.screenMargin - spacing.s1,
    paddingEnd: layout.screenMargin,
    paddingBottom: spacing.xl,
  },
  // Centred under the dots: the column's middle, less half the standing thread.
  thread: {
    position: 'absolute',
    start:
      layout.screenMargin - spacing.s1 + DOT_COLUMN / 2 - pieceSizes.thread.standingThickness / 2,
  },
  station: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.s3 },
  stationNow: { marginVertical: spacing.xs },
  dotColumn: { width: DOT_COLUMN, alignItems: 'center' },
  plainRow: { flex: 1, paddingVertical: spacing.s3, minHeight: layout.touchTarget },
  card: {
    flex: 1,
    borderRadius: radius.m,
    padding: spacing.md,
    gap: spacing.s3,
  },
  stationText: { gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  name: { flex: 1 },
  pressed: { opacity: stateOpacity.pressed },
});
