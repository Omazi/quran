import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import {
  GOAL_KINDS,
  READING_MOMENTS,
  readingMomentTime,
  type ReadingMoment,
} from '@/domain/goal-plan';
import type { LocalDate } from '@/domain/shared/local-date';
// Deep import: the time as the notifications write it, without the reminders' screens.
import { formatReminderTime, momentOfTime } from '@/features/reminders/upcoming';
import { isSupportedLanguage } from '@/i18n';
import {
  ActionButton,
  AppText,
  type ActionButtonView,
  GlassSurface,
  SegmentedChoice,
  glassVeilMinimum,
  pieceSizes,
  radius,
  useAppearance,
  useColors,
  useElevation,
  voiceStoryLayout as L,
  type IconSymbol,
} from '@/ui';

import { pageFade } from '../paging';
import { SceneDescription } from './page-copy';
import type { PageProps } from './page-props';
import { ChoiceButton, ChoiceGrid, RollingText, SettingsCard, SwitchLine } from './settings-parts';

/** Up to this text size the duration is a segmented control; above it, choices two by two. */
const SEGMENTS_UP_TO = 1.3;

/** The app's icon, as the notification shows it. */
const APP_ICON: number = require('../../../../assets/images/icon.png');

/** The moments' symbols (SF Symbols): sunrise, noon sun, sunset, moon (`data-mom`). */
const MOMENT_SYMBOLS: Readonly<Record<ReadingMoment, IconSymbol>> = {
  'after-fajr': { ios: 'sunrise', android: 'wb_twilight' },
  midday: { ios: 'sun.max', android: 'light_mode' },
  evening: { ios: 'sunset', android: 'wb_twilight' },
  'before-sleep': { ios: 'moon', android: 'dark_mode' },
};

/** A day written out: "25 février", with the year only when it is not this year's. */
export function formatKhatmaDate(date: LocalDate, today: LocalDate, language: string): string {
  const sameYear = date.slice(0, 4) === today.slice(0, 4);
  return new Intl.DateTimeFormat(`${language}-u-nu-latn`, {
    day: 'numeric',
    month: 'long',
    ...(sameYear ? {} : { year: 'numeric' }),
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}

/**
 * The settings pages slide sideways with the finger like the words (the pager moves them), fade
 * as `1 − 1.1 × distance`, and take touches once in place. With "reduce motion" they stay in
 * place and fade out, then in (`pageFade`).
 */
function usePanelStyle({
  position,
  index,
  reducedMotion,
}: Pick<PageProps, 'position' | 'index' | 'reducedMotion'>) {
  return useAnimatedStyle(() => ({
    opacity: pageFade(position.get(), index, reducedMotion),
  }));
}

/**
 * The goal (`#p14`): four goals as toggle buttons, and what the chosen one means, live — the
 * pages to read each day and the day the khatma ends, from the goal-plan domain — rolling as they
 * change; the garden above shows where a month at this pace leads (the stage).
 */
export function GoalPage(props: PageProps) {
  const { page, layout, model, actions, reducedMotion, sceneLabel } = props;
  const { t } = useTranslation('onboarding');
  const style = usePanelStyle(props);
  return (
    <>
      <SceneDescription layout={layout} label={sceneLabel} />
      <Animated.View
        style={[styles.panel, { top: layout.goalTop }, style]}
        onLayout={(event) => props.onPanelHeight?.('goal', event.nativeEvent.layout.height)}
        testID="onboarding-goal"
      >
        <AppText variant="title1" color="heading" accessibilityRole="header">
          {t(page.title)}
        </AppText>
        <AppText variant="body" color="muted" style={styles.lead}>
          {t(page.text)}
        </AppText>
        <View style={styles.block}>
          <ChoiceGrid label={t('goal.label')}>
            {GOAL_KINDS.map((goal) => (
              <ChoiceButton
                key={goal}
                label={t(`goal.options.${goal}`)}
                isSelected={model.goal === goal}
                onPress={() => actions.chooseGoal(goal)}
                testID={`onboarding-goal-${goal}`}
              />
            ))}
          </ChoiceGrid>
        </View>
        <View style={styles.block}>
          <PlanResult model={model} reducedMotion={reducedMotion} />
        </View>
      </Animated.View>
    </>
  );
}

/** What the goal means from today, in two figures that roll as the choice changes (`.res`). */
function PlanResult({
  model,
  reducedMotion,
  isCompact = false,
}: Pick<PageProps, 'model' | 'reducedMotion'> & { isCompact?: boolean }) {
  const { t, i18n } = useTranslation('onboarding');
  const colors = useColors();
  const { plan } = model;
  // Which way the figures roll: up when the pages grow (adjusting state as the plan changes).
  const [rolled, setRolled] = useState<{ pages: number; direction: 1 | -1 }>({
    pages: plan.pagesPerDay,
    direction: 1,
  });
  if (rolled.pages !== plan.pagesPerDay) {
    setRolled({ pages: plan.pagesPerDay, direction: plan.pagesPerDay >= rolled.pages ? 1 : -1 });
  }
  const { direction } = rolled;
  const isOwnPace = plan.kind === 'own-pace';
  const end = isOwnPace
    ? t('goal.whenever')
    : formatKhatmaDate(plan.endDate, model.today, i18n.language);
  return (
    <View
      accessible
      accessibilityLiveRegion="polite"
      accessibilityLabel={`${t('goal.perDay')} ${plan.pagesPerDay} ${t('goal.pagesUnit', { count: plan.pagesPerDay })}, ${t('goal.end')} ${end}`}
      testID="onboarding-plan"
    >
      <SettingsCard isRow isCompact={isCompact}>
        <View style={styles.result}>
          <AppText variant="footnote" color="muted">
            {t('goal.perDay')}
          </AppText>
          <RollingText
            text={String(plan.pagesPerDay)}
            direction={direction}
            reducedMotion={reducedMotion}
          >
            <AppText variant="title3" color="heading">
              {plan.pagesPerDay}
            </AppText>
            <AppText variant="subheadEmphasized" color="muted">
              {t('goal.pagesUnit', { count: plan.pagesPerDay })}
            </AppText>
          </RollingText>
        </View>
        <View style={[styles.result, styles.resultEnd, { borderStartColor: colors.separator }]}>
          <AppText variant="footnote" color="muted">
            {t('goal.end')}
          </AppText>
          <RollingText text={end} direction={direction} reducedMotion={reducedMotion}>
            <AppText variant="title3" color="heading" numberOfLines={1}>
              {end}
            </AppText>
          </RollingText>
        </View>
      </SettingsCard>
    </View>
  );
}

/**
 * The last page (award review v3, approved by the owner on 28 November 2026; redrawn by D81 after
 * ui-complet 2.11: « deux choix (une durée, un moment) au lieu de huit boutons ; un seul bouton
 * vert »): « Finir le Coran en » as one segmented control, the two figures it gives, « Me le
 * rappeler » and its four moments as outlined toggles (the chosen one outlined in ink, not
 * filled: the one green is the button), then « Créer mon jardin ». The decision and the button
 * on one page: one chooses, sees what it gives, and creates the garden. Since D98 (ui-award
 * `intro-11`) it all lies on a sheet of glass at the bottom, over the garden a month from now. The Friday and thirsty
 * garden reminders keep their defaults (on) and are set in Réglages (onboarding.md › Additional
 * requests: "Postpone nonessential setup flows... Provide reasonable default settings"). Each
 * group of choices is a radio group for VoiceOver; the choices stay two by two so that no word is
 * cut at any text size (typography.md › Supporting Dynamic Type).
 */
export function SetupPage(props: PageProps) {
  const { page, layout, model, actions, reducedMotion, sceneLabel } = props;
  const { t } = useTranslation('onboarding');
  const { fontScale } = useWindowDimensions();
  const style = usePanelStyle(props);
  const appearance = useAppearance();
  // The threshold's water rises from the button (D113): where it is, measured at the press, as
  // the page rests then.
  const finishButton = useRef<ActionButtonView>(null);
  const finish = () => {
    finishButton.current?.measureInWindow((x, y, width, height) =>
      actions.placeFinish({ x: x + width / 2, y: y + height / 2 }),
    );
    actions.finish();
  };
  // The content's own height: the sheet keeps it when there is room, else its room, and the
  // content scrolls inside (D122: at 320 points wide its title left the screen).
  const [contentHeight, setContentHeight] = useState<number | null>(null);
  const onContentSize = (_width: number, height: number) => {
    const rounded = Math.round(height);
    setContentHeight(rounded);
    props.onPanelHeight?.('setup', rounded);
  };
  const scrolls = contentHeight !== null && contentHeight > layout.setupRoom;
  const isReminderAsked = page.asksReminder === true;
  return (
    <>
      <SceneDescription layout={layout} label={sceneLabel} />
      <Animated.View
        style={[styles.sheet, { top: layout.goalTop, maxHeight: layout.setupRoom }, style]}
        testID="onboarding-setup"
      >
        {/* A sheet of glass over the garden a month from now (ui-award intro-11, D98): it floats
            over the scene, as the account's panel that follows it (liquid-glass.md › Where the
            material belongs); the thick glass of that panel, for the words on it. */}
        <GlassSurface
          appearance={appearance}
          shape="sheet"
          veil={glassVeilMinimum.accountPanel[appearance]}
          style={{ maxHeight: layout.setupRoom }}
          testID="onboarding-setup-glass"
        >
          <ScrollView
            style={styles.sheetScroll}
            scrollEnabled={scrolls}
            showsVerticalScrollIndicator={scrolls}
            bounces={scrolls}
            onContentSizeChange={onContentSize}
            testID="onboarding-setup-scroll"
          >
            <View style={styles.sheetContent}>
              <AppText variant="title1" color="heading" accessibilityRole="header">
                {t(page.title)}
              </AppText>
              <AppText variant="body" color="muted" style={styles.sheetLead}>
                {t(page.text)}
              </AppText>
              <AppText variant="footnoteEmphasized" color="muted" style={styles.caption}>
                {t('goal.label')}
              </AppText>
              <View style={styles.sheetCaptioned}>
                {/* One choice, a duration: the system's segmented control (segmented-controls.md ›
                Best practices: closely related choices, four segments on iPhone); in the larger
                text sizes its words would be cut, so the choices stay two by two. */}
                {fontScale > SEGMENTS_UP_TO ? (
                  <ChoiceGrid label={t('goal.label')} isCompact>
                    {GOAL_KINDS.map((goal) => (
                      <ChoiceButton
                        key={goal}
                        label={t(`goal.options.${goal}`)}
                        isSelected={model.goal === goal}
                        onPress={() => actions.chooseGoal(goal)}
                        isSmall
                        isCompact
                        tone="tonal"
                        testID={`onboarding-goal-${goal}`}
                      />
                    ))}
                  </ChoiceGrid>
                ) : (
                  <SegmentedChoice
                    label={t('goal.label')}
                    options={GOAL_KINDS.map((goal) => ({
                      value: goal,
                      label: t(`goal.options.${goal}`),
                    }))}
                    value={model.goal}
                    onChange={actions.chooseGoal}
                    fit="content"
                    testID="onboarding-goal"
                  />
                )}
              </View>
              <View style={styles.sheetResult}>
                <PlanResult model={model} reducedMotion={reducedMotion} isCompact />
              </View>
              {isReminderAsked ? (
                <View style={styles.sheetRemind}>
                  <SwitchLine
                    label={t('setup.remindLabel')}
                    value={model.remind}
                    onChange={actions.setRemind}
                    isFirst
                    isSheetHead
                    testID="onboarding-remind"
                  />
                </View>
              ) : (
                <AppText variant="footnoteEmphasized" color="muted" style={styles.caption}>
                  {t('setup.remindLabel')}
                </AppText>
              )}
              <View style={isReminderAsked ? undefined : styles.sheetCaptioned}>
                <ChoiceGrid label={t('setup.remindLabel')} isCompact>
                  {READING_MOMENTS.map((item) => (
                    <ChoiceButton
                      key={item}
                      label={t(`reminders.moments.${item}`)}
                      symbol={MOMENT_SYMBOLS[item]}
                      // Switched off, no moment is chosen; a touch on one switches it back on.
                      isSelected={model.remind && model.moment === item}
                      isDimmed={!model.remind}
                      onPress={() => actions.chooseMoment(item)}
                      isSmall
                      isCompact
                      tone="tonal"
                      testID={`onboarding-moment-${item}`}
                    />
                  ))}
                </ChoiceGrid>
              </View>
              {isReminderAsked ? <ReminderNote model={model} /> : null}
              <View style={styles.sheetFinish}>
                <ActionButton
                  label={t(model.isReplay ? 'finish.done' : 'finish.start')}
                  onPress={finish}
                  disabled={model.isFinishing}
                  measureRef={finishButton}
                  testID="onboarding-finish"
                />
              </View>
            </View>
          </ScrollView>
        </GlassSurface>
      </Animated.View>
    </>
  );
}

/**
 * What « Me le rappeler » will do, under the moments (D113): the words of the screen before the
 * alert (D100), « Un seul rappel par jour. À 20:30, seulement si ton objectif du jour n'est pas
 * atteint. », its time the moment's; switched off, where to turn it on. Said again by VoiceOver
 * when it changes (a polite live region).
 */
function ReminderNote({ model }: Pick<PageProps, 'model'>) {
  const { t, i18n } = useTranslation(['onboarding', 'notifications']);
  const language = isSupportedLanguage(i18n.language) ? i18n.language : 'en';
  const time = formatReminderTime(momentOfTime(readingMomentTime(model.moment)), language);
  const words = model.remind
    ? `${t('notifications:ask.title')} ${t('notifications:ask.text', { time })}`
    : t('onboarding:setup.noReminder');
  return (
    <AppText
      variant="footnote"
      color="muted"
      style={styles.sheetNote}
      accessibilityLiveRegion="polite"
      testID="onboarding-remind-note"
    >
      {words}
    </AppText>
  );
}

/**
 * The reminders (`#p15`): the moment of the daily reading as toggle buttons, the notification it
 * will bring (its words follow the goal and the moment), two switches, and the one button of the
 * flow, "Créer mon jardin". When the system's alert follows it, VoiceOver hears so in its hint
 * (privacy.md › Requesting permission); the prototype has no sentence for it on screen.
 */
export function RemindersPage(props: PageProps) {
  const { page, layout, model, actions, sceneLabel } = props;
  const { t, i18n } = useTranslation('onboarding');
  const style = usePanelStyle(props);
  const colors = useColors();
  const shadow = useElevation('floating');
  const { plan } = model;
  const moment = t(`reminders.inSentence.${model.moment}`);
  const body =
    plan.kind === 'own-pace'
      ? t('reminders.bodyOwnPace', { moment })
      : t('reminders.body', {
          count: plan.pagesPerDay,
          moment,
          date: formatKhatmaDate(plan.endDate, model.today, i18n.language),
        });
  return (
    <>
      <SceneDescription layout={layout} label={sceneLabel} />
      <Animated.View
        style={[styles.panel, { top: layout.remindersTop }, style]}
        onLayout={(event) => props.onPanelHeight?.('reminders', event.nativeEvent.layout.height)}
        testID="onboarding-reminders"
      >
        <AppText variant="title1" color="heading" accessibilityRole="header">
          {t(page.title)}
        </AppText>
        <AppText variant="body" color="muted" style={styles.lead}>
          {t(page.text)}
        </AppText>
        <View style={styles.block}>
          <ChoiceGrid label={t('reminders.momentLabel')}>
            {READING_MOMENTS.map((item) => (
              <ChoiceButton
                key={item}
                label={t(`reminders.moments.${item}`)}
                symbol={MOMENT_SYMBOLS[item]}
                isSelected={model.moment === item}
                onPress={() => actions.chooseMoment(item)}
                isSmall
                testID={`onboarding-moment-${item}`}
              />
            ))}
          </ChoiceGrid>
        </View>
        <View
          style={[
            styles.notification,
            {
              backgroundColor: colors.notificationSurface,
              borderColor: colors.notificationEdge,
              boxShadow: shadow,
            },
          ]}
          accessible
          accessibilityLabel={`${t('reminders.previewLabel')}. ${t('reminders.notificationTitle')}. ${body}`}
          testID="onboarding-notification"
        >
          <Image source={APP_ICON} style={styles.icon} accessible={false} />
          <View style={styles.notificationText}>
            <View style={styles.notificationTop}>
              <AppText
                variant="subheadEmphasized"
                color="heading"
                numberOfLines={1}
                style={styles.flex}
              >
                {t('reminders.notificationTitle')}
              </AppText>
              <AppText variant="footnote" color="muted">
                {t('reminders.now')}
              </AppText>
            </View>
            <AppText variant="subhead" color="heading">
              {body}
            </AppText>
          </View>
        </View>
        <View style={styles.block}>
          <SettingsCard>
            <SwitchLine
              label={t('reminders.fridayKahf')}
              value={model.fridayKahf}
              onChange={actions.setFridayKahf}
              isFirst
              testID="onboarding-friday"
            />
            <SwitchLine
              label={t('reminders.thirsty')}
              value={model.thirstyGarden}
              onChange={actions.setThirstyGarden}
              isFirst={false}
              testID="onboarding-thirsty"
            />
          </SettingsCard>
        </View>
        <View style={styles.finish}>
          <ActionButton
            label={t(model.isReplay ? 'finish.done' : 'finish.start')}
            onPress={actions.finish}
            disabled={model.isFinishing}
            testID="onboarding-finish"
          />
        </View>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  panel: { position: 'absolute', start: L.margin, end: L.margin },
  sheet: {
    position: 'absolute',
    start: pieceSizes.accountPanelMargin,
    end: pieceSizes.accountPanelMargin,
  },
  sheetScroll: { flexGrow: 0, borderRadius: radius.l },
  // The mockup's `.sheet` (D122): 20 points above, 18 on the sides and below.
  sheetContent: {
    paddingTop: L.setupSheetPadding,
    paddingHorizontal: L.setupSheetPaddingSide,
    paddingBottom: L.setupSheetPaddingBottom,
  },
  sheetLead: { marginTop: L.setupLeadGap },
  sheetCaptioned: { marginTop: L.setupCaptionBelow },
  sheetResult: { marginTop: L.setupResultGap },
  sheetRemind: { marginTop: L.setupRemindAbove, marginBottom: L.setupRemindBelow },
  sheetNote: { marginTop: L.setupNoteGap },
  sheetFinish: { marginTop: L.setupFinishGap },
  lead: { marginTop: L.leadGap },
  block: { marginTop: L.panelGap },
  result: { flex: 1, minWidth: 0 },
  resultEnd: {
    flex: 1.45,
    borderStartWidth: StyleSheet.hairlineWidth,
    paddingStart: L.cardPadding,
    marginStart: L.cardPadding,
  },
  notification: {
    marginTop: L.panelGap,
    flexDirection: 'row',
    alignItems: 'center',
    gap: L.notificationGap,
    padding: L.notificationPadding,
    borderRadius: L.notificationRadius,
    borderWidth: StyleSheet.hairlineWidth,
  },
  icon: {
    width: L.notificationIcon,
    height: L.notificationIcon,
    borderRadius: L.notificationIconRadius,
  },
  notificationText: { flex: 1, minWidth: 0 },
  notificationTop: { flexDirection: 'row', alignItems: 'baseline', gap: L.choiceIconGap },
  flex: { flex: 1 },
  finish: { marginTop: L.finishGap },
  caption: { marginTop: L.panelGap },
  captioned: { marginTop: L.leadGap },
  note: { marginTop: L.leadGap },
});
