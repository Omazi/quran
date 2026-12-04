import { useTranslation } from 'react-i18next';
import {
  useGenderedTranslation,
  choiceOfGender,
  GENDER_CHOICES,
  genderOfChoice,
} from '@/features/gender';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  ActionButton,
  Button,
  Card,
  ChoiceRow,
  GroupedList,
  Icon,
  ListRow,
  ListSection,
  Screen,
  spacing,
  type IconSymbol,
} from '@/ui';

import { AccountSection } from '@/features/account';
// Deep import: the time as the notifications write it; the reminders' index imports this feature.
import { formatReminderTime, momentOfTime } from '@/features/reminders/upcoming';
import { isSupportedLanguage } from '@/i18n';
import { DiagnosticsSection } from '@/features/diagnostics';
import { SyncStatusSection } from '@/features/sync';

import { APPEARANCE_CHOICES, useAppearanceChoice } from './appearance';
import { DailyGoalRow, useGoalNote } from './daily-goal-section';
import { FeedbackSection } from './feedback-section';
import { PhoneticsRows, usePhoneticsShown } from './phonetics-section';
import { RemindersSection } from './reminders-section';
import { remindersSummary } from './reminders-summary';
import type { SettingsActions, SettingsModel } from './use-settings';
import { VersionSection } from './voice-diagnostics-section';

export interface SettingsScreenProps {
  model: SettingsModel;
  actions: SettingsActions;
  /** Opens "Mentions et licences" (the route gives it; the profile's sections have no row). */
  onOpenLicences?: () => void;
  /**
   * Opens Réglages › Notifications (D100). Given, the reminders are one row that opens their
   * page; left out, they stay a section of this page.
   */
  onOpenNotifications?: () => void;
}

const NOTICE_SYMBOL: IconSymbol = { ios: 'info.circle', android: 'info' };

/**
 * The settings: a grouped list of the few things the system does not already decide
 * (settings.md › Best practices) — the language, what the person says they are ("Je suis"), the
 * daily goal, the reminders
 * (managing-notifications.md › Best practices) — and the way back to the introduction
 * (onboarding.md › Best practices). A page opened from the last card of the profile: its title is
 * in the system navigation bar, which the route gives it.
 *
 * The rows and controls stay the system's (switches, stepper, time pickers, pop-up menu); the list
 * takes the garden appearance, the warm canvas of the validated mockups with its groups on white
 * cards, so the page belongs to the same app as the profile that opens it.
 */
export function SettingsScreen({
  model,
  actions,
  onOpenLicences,
  onOpenNotifications,
}: SettingsScreenProps) {
  const { t } = useTranslation('settings');
  return (
    <Screen background="canvas" hasScrollingList testID="settings">
      <GroupedList appearance="garden" testID="settings-list">
        <DataResetNoticeSection model={model} actions={actions} />
        {/* The account: how the person is signed in, the pseudo, signing out (docs/design/compte). */}
        <AccountSection />
        <SettingsSections
          model={model}
          actions={actions}
          onOpenNotifications={onOpenNotifications}
        />
        {/* The backup of the progress, on the phone and in the account (docs/specs/sync.md). */}
        <SyncStatusSection />
        {/* The last closure the app noted, when there is one (src/features/diagnostics). */}
        <DiagnosticsSection />
        {/* The way back to the introduction (onboarding.md › Best practices), then who made what
            the app shows and the licences (audit of 27 November 2026, L4): one group of two rows
            rather than two groups of one (D110: one shape of group). */}
        <ListSection>
          <ListRow
            label={t('introduction.replay')}
            onPress={actions.replayIntroduction}
            testID="replay-introduction"
          />
          {onOpenLicences === undefined ? null : (
            <ListRow
              label={t('licences.row')}
              onPress={onOpenLicences}
              testID="settings-licences"
            />
          )}
        </ListSection>
        {/* The version; a long press on it shows the voice diagnostics (hidden). */}
        <VersionSection />
      </GroupedList>
    </Screen>
  );
}

/**
 * Stored data that could not be read back, said in the interface, not in an alert at launch
 * (alerts.md › Best practices), and only until the person has read it. Nothing otherwise.
 */
export function DataResetNoticeSection({ model, actions }: SettingsScreenProps) {
  const { t } = useTranslation('settings');
  if (model.dataResetNotice === null) return null;
  return (
    <ListSection
      title={t('dataResetNotice.title')}
      footer={t(`dataResetNotice.${model.dataResetNotice}`)}
    >
      <Button
        label={t('dataResetNotice.dismiss')}
        variant="plain"
        onPress={actions.dismissDataResetNotice}
        testID="dismiss-data-reset-notice"
      />
    </ListSection>
  );
}

/**
 * The same notice as a card of the mockups, for a screen built of cards (the profile), where a
 * section of a list cannot sit: a symbol and a title, what happened, and the button that says it
 * was read (alerts.md › Best practices: in the interface, not in an alert).
 */
export function DataResetNoticeCard({ model, actions }: SettingsScreenProps) {
  const { t } = useTranslation('settings');
  if (model.dataResetNotice === null) return null;
  return (
    <Card tone="inset" testID="data-reset-notice">
      <View style={styles.notice}>
        <View style={styles.noticeTitle}>
          <Icon symbol={NOTICE_SYMBOL} textStyle="headline" color="actionTint" />
          <AppText variant="headline" accessibilityRole="header" style={styles.noticeTitleText}>
            {t('dataResetNotice.title')}
          </AppText>
        </View>
        <AppText variant="subhead">{t(`dataResetNotice.${model.dataResetNotice}`)}</AppText>
        {/* On a card, not in a list: the app's own button (D87). */}
        <ActionButton
          label={t('dataResetNotice.dismiss')}
          variant="plain"
          fullWidth={false}
          onPress={actions.dismissDataResetNotice}
          testID="dismiss-data-reset-notice"
        />
      </View>
    </Card>
  );
}

/** Each group names itself (D110): no header is given from outside any more. */
export type SettingsSectionsProps = SettingsScreenProps;

/**
 * The sections of the settings, to place in a `GroupedList`, in the five groups of the audit A to
 * Z (D110; `06-reglages`, validated on 4 December 2026), named by use: « Lecture » (the pages per
 * day and the phonetics, what changes the reading), « Rappels », « Affichage » (the language and
 * the appearance, which the note on the gender no longer sits under), « Toi » (« Je suis » and its
 * note). The account comes before them, the rest of the page after. Few settings, grouped so that
 * each is found where it is expected (settings.md › Best practices: minimize the number of
 * settings; lists-and-tables.md › Style: headers and space separate the groups).
 */
export function SettingsSections({ model, actions, onOpenNotifications }: SettingsSectionsProps) {
  const { t } = useGenderedTranslation('settings');
  const { i18n } = useTranslation();
  const appearance = useAppearanceChoice();
  const goalNote = useGoalNote(model.dailyGoal);
  const isPhoneticsShown = usePhoneticsShown();
  const languageOptions = model.language.options.map((choice) => ({
    value: choice,
    label: t(`language.options.${choice}`),
  }));
  // One note at a time, under the choice (pop-up-buttons.md › Best practices: explanatory text
  // below the list). The restart comes first: it is what the person can act on now.
  const languageNote = model.language.needsRestart
    ? t('language.restartNote')
    : model.language.isDeviceLanguageMissing
      ? t('language.deviceLanguageMissing')
      : undefined;
  // The owner's line on the phonetics (D58) joins the goal's note while phonetics are shown.
  const readingNote = isPhoneticsShown ? `${goalNote}\n${t('phonetics.note')}` : goalNote;
  const summary = remindersSummary(model.reminders);
  const language = isSupportedLanguage(i18n.language) ? i18n.language : 'en';
  return (
    <>
      <ListSection title={t('groups.reading')} footer={readingNote}>
        <DailyGoalRow model={model.dailyGoal} onChange={actions.setDailyGoalPages} />
        <PhoneticsRows />
      </ListSection>
      {onOpenNotifications === undefined ? (
        <RemindersSection
          title={t('reminders.title')}
          model={model.reminders}
          onChange={actions.changeReminders}
          onOpenSystemSettings={actions.openSystemSettings}
          onRequestPermission={actions.requestNotificationPermission}
        />
      ) : (
        // The reminders have their own page (D100); the row says what they will do.
        <ListSection title={t('reminders.title')}>
          <ListRow
            label={t('notifications.row')}
            value={t(summary.key, {
              time:
                summary.time === null
                  ? undefined
                  : formatReminderTime(momentOfTime(summary.time), language),
            })}
            onPress={onOpenNotifications}
            testID="settings-notifications"
          />
        </ListSection>
      )}
      <ListSection title={t('groups.display')} footer={languageNote}>
        <ChoiceRow
          label={t('language.label')}
          options={languageOptions}
          value={model.language.selected}
          onChange={actions.selectLanguage}
          testID="language"
        />
        {model.language.needsRestart ? (
          <Button
            label={t('language.restart')}
            variant="plain"
            onPress={actions.restartApp}
            testID="restart-app"
          />
        ) : null}
        <ChoiceRow
          label={t('appearance.label')}
          options={APPEARANCE_CHOICES.map((choice) => ({
            value: choice,
            label: t(`appearance.options.${choice}`),
          }))}
          value={appearance.choice}
          onChange={appearance.setChoice}
          testID="appearance"
        />
      </ListSection>
      {/* "Je suis": so that the words that speak to the person, and of them, agree (ui-award,
          step 6). Its note is about it alone. */}
      <ListSection title={t('groups.you')} footer={t('gender.note')}>
        <ChoiceRow
          label={t('gender.label')}
          options={GENDER_CHOICES.map((choice) => ({
            value: choice,
            label: t(`gender.options.${choice}`),
          }))}
          value={choiceOfGender(model.gender)}
          onChange={(choice) => actions.setGender(genderOfChoice(choice))}
          testID="gender"
        />
      </ListSection>
      <FeedbackSection
        title={t('feedback.title')}
        model={model.feedback}
        onSoundsChange={actions.setSoundsEnabled}
        onHapticsChange={actions.setHapticsEnabled}
      />
    </>
  );
}

const styles = StyleSheet.create({
  notice: { rowGap: spacing.sm, alignItems: 'flex-start' },
  noticeTitle: { flexDirection: 'row', alignItems: 'center', columnGap: spacing.sm },
  noticeTitleText: { flexShrink: 1 },
});
