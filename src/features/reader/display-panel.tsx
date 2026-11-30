import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { useGenderedTranslation } from '@/features/gender';
// Deep import: the home feature's index imports the reader; the sheet is a leaf piece of it.
import { DismissibleSheet } from '@/features/home/dismissible-sheet';
import type { PhoneticDisplay, ReaderScript } from '@/store';
import {
  AppText,
  Icon,
  layout,
  radius,
  spacing,
  stateOpacity,
  useColors,
  useColorValues,
  useElevation,
  type IconSymbol,
} from '@/ui';

import { ReaderSegmented, type ReaderChoiceOption } from './contents-parts';
import { TextSizeRow, type TextSizeRowProps } from './reader-chrome';

const CHECK_SYMBOL: IconSymbol = { ios: 'checkmark', android: 'check' };

/**
 * The phonetics, as the mockup names them (ui-award `reader-aa`): none, on a tap on a word, under
 * each verse; and the phonetics alone, kept from D58 (deviation of D91).
 */
type PhoneticChoice = 'none' | 'onTap' | 'underVerse' | 'only';

const CHOICES: readonly PhoneticChoice[] = ['none', 'onTap', 'underVerse', 'only'];

/** The row checked for the stored display and tap on a word. */
export function phoneticChoiceOf(display: PhoneticDisplay, wordTap: boolean): PhoneticChoice {
  if (display === 'phonetic') return 'only';
  if (display === 'arabic-phonetic') return 'underVerse';
  return wordTap ? 'onTap' : 'none';
}

export interface DisplayPanelProps extends TextSizeRowProps {
  /** The script of the Arabic, Uthmani or simple (refonte 6.5: moved here from the bottom bar). */
  script: ReaderScript;
  onChooseScript: (script: ReaderScript) => void;
  display: PhoneticDisplay;
  wordTap: boolean;
  colours: boolean;
  onChooseDisplay: (display: PhoneticDisplay) => void;
  onWordTapChange: (enabled: boolean) => void;
  onColoursChange: (enabled: boolean) => void;
  onClose: () => void;
}

/**
 * « Affichage » (ui-award `reader-aa`, D91): one sheet, three settings, nothing else — the script,
 * « Uthmani | Simple », a segmented control (segmented-controls.md › Best practices: closely
 * related choices, nouns); the size of the text, a track between a small and a large letter
 * (sliders.md › Customize a slider's appearance: the minimum on the leading side); the phonetics,
 * a grouped list with a check on the one chosen (menus.md › Toggled items). The colour of the hard
 * sounds stays as a switch under it while phonetics are shown (toggles.md › Best practices). A
 * sheet for a short task, closed by its grabber, a swipe down or a tap outside (sheets.md ›
 * Mobile: include a grabber, support swiping to dismiss).
 */
export function DisplayPanel({
  script,
  onChooseScript,
  display,
  wordTap,
  colours,
  onChooseDisplay,
  onWordTapChange,
  onColoursChange,
  onClose,
  ...size
}: DisplayPanelProps) {
  const { t } = useGenderedTranslation('reader');
  const colors = useColors();
  const cardShadow = useElevation('card');
  const scripts: readonly ReaderChoiceOption<ReaderScript>[] = [
    { value: 'uthmani', label: t('script.uthmani') },
    { value: 'imlaei', label: t('script.imlaei') },
  ];
  const chosen = phoneticChoiceOf(display, wordTap);
  const choose = (choice: PhoneticChoice) => {
    switch (choice) {
      case 'none':
        onChooseDisplay('arabic');
        onWordTapChange(false);
        return;
      case 'onTap':
        onChooseDisplay('arabic');
        onWordTapChange(true);
        return;
      case 'underVerse':
        onChooseDisplay('arabic-phonetic');
        return;
      case 'only':
        onChooseDisplay('phonetic');
        return;
    }
  };
  return (
    <DismissibleSheet
      onDismiss={onClose}
      closeLabel={t('display.close')}
      testID="reader-text-size-panel"
      closeTestID="reader-display-close"
      contentStyle={styles.sheet}
    >
      <AppText variant="title2" color="heading" accessibilityRole="header">
        {t('display.title')}
      </AppText>
      <View style={styles.section}>
        <SectionTitle>{t('script.label')}</SectionTitle>
        <ReaderSegmented
          label={t('script.label')}
          options={scripts}
          value={script}
          onChange={onChooseScript}
          testID="reader-script"
        />
      </View>
      <View style={styles.section}>
        <SectionTitle>{t('textSize.label')}</SectionTitle>
        <TextSizeRow {...size} isWide />
      </View>
      <View style={styles.section}>
        <SectionTitle>{t('display.phonetics')}</SectionTitle>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel={t('display.phonetics')}
          style={[styles.group, { backgroundColor: colors.card, boxShadow: cardShadow }]}
        >
          {CHOICES.map((choice, index) => (
            <ChoiceRow
              key={choice}
              label={t(`display.${choice}`)}
              isChosen={choice === chosen}
              hasDivider={index > 0}
              onPress={() => choose(choice)}
              testID={`reader-display-${choice}`}
            />
          ))}
        </View>
        {chosen === 'none' ? null : <ColoursLine value={colours} onChange={onColoursChange} />}
      </View>
      <AppText variant="footnote" color="ink2">
        {t('display.awake')}
      </AppText>
    </DismissibleSheet>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <View style={styles.sectionTitle}>
      <AppText variant="footnoteEmphasized" color="ink2" accessibilityRole="header">
        {children}
      </AppText>
    </View>
  );
}

function ChoiceRow({
  label,
  isChosen,
  hasDivider,
  onPress,
  testID,
}: {
  label: string;
  isChosen: boolean;
  hasDivider: boolean;
  onPress: () => void;
  testID: string;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: isChosen }}
      accessibilityLabel={label}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {hasDivider ? (
        <View style={[styles.rowDivider, { backgroundColor: colors.hairlineStrong }]} />
      ) : null}
      <AppText variant="body" color="ink" style={styles.rowLabel}>
        {label}
      </AppText>
      {isChosen ? <Icon symbol={CHECK_SYMBOL} textStyle="headline" color="actionInk" /> : null}
    </Pressable>
  );
}

function ColoursLine({ value, onChange }: { value: boolean; onChange: (value: boolean) => void }) {
  const { t } = useGenderedTranslation('reader');
  const values = useColorValues();
  const title = t('phonetics.colours.title');
  const detail = t('phonetics.colours.detail');
  return (
    <View style={styles.switchLine}>
      <View style={styles.switchWords} accessible={false}>
        <AppText variant="subhead" color="ink">
          {title}
        </AppText>
        <AppText variant="footnote" color="ink2">
          <Text style={[styles.letters, { color: values.phonHard }]}>
            {`${t('phonetics.colours.letters')} `}
          </Text>
          {detail}
        </AppText>
      </View>
      <Switch
        accessibilityLabel={title}
        accessibilityHint={detail}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: values.action, false: values.glassWell }}
        thumbColor={values.onAction}
        testID="reader-phonetic-colours"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { rowGap: spacing.lg },
  section: { rowGap: spacing.sm },
  sectionTitle: { paddingHorizontal: spacing.xs },
  group: { borderRadius: radius.m, overflow: 'hidden' },
  row: {
    minHeight: layout.touchTarget + spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + spacing.xs / 2,
  },
  rowDivider: {
    position: 'absolute',
    top: 0,
    start: spacing.md,
    end: 0,
    height: StyleSheet.hairlineWidth,
  },
  rowLabel: { flex: 1 },
  letters: { fontWeight: '600' },
  switchLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + spacing.xs,
    minHeight: layout.touchTarget,
    paddingHorizontal: spacing.xs,
  },
  switchWords: { flex: 1, minWidth: 0 },
  pressed: { opacity: stateOpacity.pressed },
});
