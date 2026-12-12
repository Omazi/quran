import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import {
  GOAL_KINDS,
  READING_MOMENTS,
  readingMomentTime,
  type ReadingMoment,
} from '@/domain/goal-plan';
import type { OnboardingActions, OnboardingModel } from '@/features/onboarding';
// Deep imports: the onboarding's own choice buttons (the large text sizes) and its date.
import { formatKhatmaDate } from '@/features/onboarding/pages/settings-pages';
import { ChoiceButton, ChoiceGrid } from '@/features/onboarding/pages/settings-parts';
// Deep import: the time as the notifications write it, without the reminders' screens.
import { formatReminderTime, momentOfTime } from '@/features/reminders/upcoming';
import { isSupportedLanguage } from '@/i18n';
import {
  ActionButton,
  AppText,
  GlassSurface,
  MenuPicker,
  SegmentedChoice,
  glassVeilMinimum,
  layout,
  motion,
  spacing,
  useSafeInsets,
} from '@/ui';

import { FIRST_DAY_MOTION } from './config';

/** Up to this text size the duration is a segmented control; above it, choices two by two. */
const SEGMENTS_UP_TO = 1.3;
const SHEET_EASING = Easing.bezier(...motion.curves.sheet);

type ReminderChoice = ReadingMoment | 'off';

export interface GoalSheetProps {
  model: OnboardingModel;
  actions: OnboardingActions;
  appearance: 'light' | 'dark';
  /** False once « Créer mon jardin » is done: the sheet goes down, then `onLeft`. */
  isShown: boolean;
  isMotionReduced: boolean;
  /** Where the sheet's top is on the screen, once laid out: the garden rests above it. */
  onTop: (top: number) => void;
  onLeft: () => void;
}

/**
 * The goal (D150, the mockup's 7th screen): a sheet of glass rises from the foot over the garden
 * back at day one — its title, the pace (segmented-controls.md › Best practices: four closely
 * related choices), what the pace means live, the reminder (a pop-up button, pop-up-buttons.md:
 * one of mutually exclusive choices), and « Créer mon jardin ». The words that the reminder will
 * do are said under it, before the system's alert (privacy.md › Requesting permission; D100,
 * D113). It rises and goes down on the iOS sheet's own curve (gestures skill › Sheets: the Vaul
 * curve, 500 ms; spatial consistency: it leaves the way it came), in a fade with Reduce Motion.
 * Once it is down, the home is already there: nothing to replay (D150).
 */
export function GoalSheet({
  model,
  actions,
  appearance,
  isShown,
  isMotionReduced,
  onTop,
  onLeft,
}: GoalSheetProps) {
  const { t, i18n } = useTranslation(['onboarding', 'notifications']);
  const { fontScale, height: screenHeight } = useWindowDimensions();
  const insets = useSafeInsets();
  const [height, setHeight] = useState<number | null>(null);
  const shown = useSharedValue(0);

  useEffect(() => {
    // Never laid out (nothing on the screen to move): it is down at once.
    if (height === null) {
      if (!isShown) onLeft();
      return;
    }
    const duration = isMotionReduced ? FIRST_DAY_MOTION.reducedFadeMs : FIRST_DAY_MOTION.sheetMs;
    shown.set(
      withTiming(isShown ? 1 : 0, { duration, easing: SHEET_EASING }, (finished) => {
        if (finished === true && !isShown) runOnJS(onLeft)();
      }),
    );
  }, [isShown, height, isMotionReduced, shown, onLeft]);

  const sheetStyle = useAnimatedStyle(() =>
    isMotionReduced
      ? { opacity: shown.get() }
      : { transform: [{ translateY: (1 - shown.get()) * (height ?? screenHeight) }] },
  );

  const onLayout = (event: LayoutChangeEvent) => {
    const { y, height: measured } = event.nativeEvent.layout;
    setHeight(measured);
    onTop(y);
  };

  const language = isSupportedLanguage(i18n.language) ? i18n.language : 'en';
  const { plan } = model;
  const reminder: ReminderChoice = model.remind ? model.moment : 'off';
  const time = formatReminderTime(momentOfTime(readingMomentTime(model.moment)), language);
  const note = model.remind
    ? `${t('notifications:ask.title')} ${t('notifications:ask.text', { time })}`
    : t('onboarding:setup.noReminder');
  const ends =
    plan.kind === 'own-pace'
      ? t('onboarding:goal.whenever')
      : t('onboarding:firstDay.endsOn', {
          date: formatKhatmaDate(plan.endDate, model.today, language),
        });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View
        style={[styles.room, { maxHeight: screenHeight - insets.top - spacing.xxl }, sheetStyle]}
        onLayout={onLayout}
        testID="first-day-goal"
      >
        <GlassSurface
          appearance={appearance}
          shape="sheet"
          veil={glassVeilMinimum.accountPanel[appearance]}
          testID="first-day-goal-glass"
        >
          <ScrollView bounces={false} contentContainerStyle={{ paddingBottom: insets.bottom }}>
            <View style={styles.content}>
              <AppText variant="title1" color="heading" accessibilityRole="header">
                {t('onboarding:pages.setup.title')}
              </AppText>
              <AppText variant="body" color="muted">
                {t('onboarding:pages.setup.text')}
              </AppText>
              <AppText variant="footnoteEmphasized" color="muted" style={styles.caption}>
                {t('onboarding:goal.label')}
              </AppText>
              {fontScale > SEGMENTS_UP_TO ? (
                <ChoiceGrid label={t('onboarding:goal.label')} isCompact>
                  {GOAL_KINDS.map((goal) => (
                    <ChoiceButton
                      key={goal}
                      label={t(`onboarding:goal.options.${goal}`)}
                      isSelected={model.goal === goal}
                      onPress={() => actions.chooseGoal(goal)}
                      isSmall
                      isCompact
                      tone="tonal"
                      testID={`first-day-goal-${goal}`}
                    />
                  ))}
                </ChoiceGrid>
              ) : (
                <SegmentedChoice
                  label={t('onboarding:goal.label')}
                  options={GOAL_KINDS.map((goal) => ({
                    value: goal,
                    label: t(`onboarding:goal.options.${goal}`),
                  }))}
                  value={model.goal}
                  onChange={actions.chooseGoal}
                  fit="content"
                  testID="first-day-goal-pace"
                />
              )}
              <View
                style={styles.result}
                accessible
                accessibilityLiveRegion="polite"
                testID="first-day-goal-plan"
              >
                <AppText variant="headline" color="heading">
                  {t('onboarding:firstDay.perDay', { count: plan.pagesPerDay })}
                </AppText>
                <AppText variant="subhead" color="muted">
                  {ends}
                </AppText>
              </View>
              <View style={styles.reminder}>
                <AppText variant="body" color="heading" style={styles.reminderLabel}>
                  {t('onboarding:setup.remindLabel')}
                </AppText>
                <MenuPicker<ReminderChoice>
                  label={t('onboarding:setup.remindLabel')}
                  options={[
                    ...READING_MOMENTS.map((moment) => ({
                      value: moment,
                      label: t(`onboarding:reminders.moments.${moment}`),
                    })),
                    { value: 'off' as const, label: t('onboarding:firstDay.remindOff') },
                  ]}
                  value={reminder}
                  onChange={(choice) =>
                    choice === 'off' ? actions.setRemind(false) : actions.chooseMoment(choice)
                  }
                  testID="first-day-remind"
                />
              </View>
              <AppText
                variant="footnote"
                color="muted"
                accessibilityLiveRegion="polite"
                testID="first-day-remind-note"
              >
                {note}
              </AppText>
              <View style={styles.finish}>
                <ActionButton
                  label={t('onboarding:finish.start')}
                  onPress={actions.finish}
                  disabled={model.isFinishing}
                  testID="first-day-finish"
                />
              </View>
            </View>
          </ScrollView>
        </GlassSurface>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  room: { position: 'absolute', start: 0, end: 0, bottom: 0 },
  content: {
    paddingHorizontal: layout.screenMargin,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
    rowGap: spacing.sm,
  },
  caption: { marginTop: spacing.sm },
  result: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    columnGap: spacing.md,
    marginTop: spacing.xs,
  },
  reminder: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: spacing.md,
    minHeight: layout.touchTarget,
  },
  reminderLabel: { flexShrink: 1 },
  finish: { marginTop: spacing.sm },
});
