import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon, spacing, stateOpacity, useColorValues, type IconSymbol } from '@/ui';
import { useTranslation } from 'react-i18next';

import type { ReadsArabicAnswer } from './phonetics';

const CHECK_SYMBOL: IconSymbol = { ios: 'checkmark', android: 'check' };

/** Sizes of the validated mockup (`.ob .opt`): the row and its radio. */
const SIZES = { row: 70, radio: 26 } as const;

export interface ReadsArabicRowProps {
  readonly answer: ReadsArabicAnswer;
  readonly isChosen: boolean;
  /** A hairline above the row: every row but the first. */
  readonly hasDivider: boolean;
  readonly onPress: () => void;
  readonly testID: string;
}

/**
 * One answer of « Tu lis l'arabe ? » (D58): its word, what it sets, and a radio at the end. The
 * page of the presentation and the sheet of the reader (D114) draw the same rows from here, so the
 * question has one set of words and one look. A radio button for a screen reader, which hears the
 * word then what it sets, and whether it is chosen (lists-and-tables.md › Best practices; the
 * answer is never shown by colour alone: the radio is filled and carries a check). 70 points tall:
 * above the 44 of a touch target (buttons.md › Best practices).
 */
export function ReadsArabicRow({
  answer,
  isChosen,
  hasDivider,
  onPress,
  testID,
}: ReadsArabicRowProps) {
  const { t } = useTranslation('onboarding');
  const values = useColorValues();
  const title = t(`readsArabic.answers.${answer}.title`);
  const detail = t(`readsArabic.answers.${answer}.detail`);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: isChosen }}
      accessibilityLabel={`${title}, ${detail}`}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.row,
        isChosen && { backgroundColor: values.actionTonal },
        pressed && styles.pressed,
      ]}
    >
      {hasDivider ? (
        <View style={[styles.divider, { backgroundColor: values.glassDivider }]} />
      ) : null}
      <View style={styles.rowText}>
        <AppText variant="headline" color="heading">
          {title}
        </AppText>
        <AppText variant="footnote" color="muted">
          {detail}
        </AppText>
      </View>
      <View
        style={[
          styles.radio,
          isChosen
            ? { backgroundColor: values.action, borderColor: values.action }
            : { borderColor: values.pageDot },
        ]}
      >
        {isChosen ? <Icon symbol={CHECK_SYMBOL} textStyle="footnote" color="onAction" /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: SIZES.row,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md - 2,
    paddingHorizontal: spacing.md + 2,
  },
  divider: {
    position: 'absolute',
    top: 0,
    start: spacing.md + 2,
    end: 0,
    height: StyleSheet.hairlineWidth,
  },
  rowText: { flex: 1, gap: 3 },
  radio: {
    width: SIZES.radio,
    height: SIZES.radio,
    borderRadius: SIZES.radio / 2,
    borderWidth: 1.6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: stateOpacity.pressed },
});
