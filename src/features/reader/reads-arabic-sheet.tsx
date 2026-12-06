import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

// Deep import: the home feature's index imports the reader; the sheet is a leaf piece of it.
import { DismissibleSheet } from '@/features/home/dismissible-sheet';
import { AppText, radius, spacing, useColors, useElevation } from '@/ui';

import { READER_CONFIG } from './config';
import { READS_ARABIC_ANSWERS, type ReadsArabicAnswer } from './phonetics';
import { ReadsArabicRow } from './reads-arabic-row';

export interface ReadsArabicSheetProps {
  /** The answer given in this sheet, or null while the person has not answered. */
  readonly chosen: ReadsArabicAnswer | null;
  /** Applies the answer to the settings at once (what the presentation's page does). */
  readonly onChoose: (answer: ReadsArabicAnswer) => void;
  /** Closes the sheet: by its grabber, a swipe, a touch outside, or after an answer. */
  readonly onClose: () => void;
}

/**
 * « Tu lis l'arabe ? » on the page being read (D114; mockup `decouverte-tu-lis-l-arabe`): the
 * question of the presentation, asked where it serves, over the real page, at the first opening of
 * the reader. The same words and the same three rows as the presentation's tenth page
 * (`ReadsArabicRow`), in a sheet with a grabber that a swipe, a touch outside or the grabber
 * closes (sheets.md › Mobile (iOS, iPadOS): a grabber, swipe to dismiss). It blocks nothing: closed
 * without an answer, the settings keep their default and the Arabic shows alone, and the last line
 * says where to change it (onboarding.md › Consider providing a collection of context-specific
 * tips). An answer applies at once behind the sheet, so the person sees the page change, and the
 * sheet closes by itself a moment later (`chosenCloseMs`).
 *
 * As in the mockup (`.asheet` of strong glass, cream over the dimmed page; `.opts` of `--card` with
 * the card's shadow), the sheet is the reading paper and the three answers sit on a white card:
 * the white veil of glass they had vanished on a white sheet (D120). At night the card is the
 * lighter of the two, as raised surfaces are (dark-mode.md › Dark Mode colors).
 */
export function ReadsArabicSheet({ chosen, onChoose, onClose }: ReadsArabicSheetProps) {
  const { t } = useTranslation('onboarding');
  const { t: tReader } = useTranslation('reader');
  const colors = useColors();
  const cardShadow = useElevation('card');
  const { chosenCloseMs } = READER_CONFIG.discoveries;
  useEffect(() => {
    if (chosen === null) return undefined;
    const timer = setTimeout(onClose, chosenCloseMs);
    return () => clearTimeout(timer);
  }, [chosen, onClose, chosenCloseMs]);
  return (
    <DismissibleSheet
      onDismiss={onClose}
      closeLabel={tReader('discover.readsArabic.close')}
      testID="reader-reads-arabic"
      closeTestID="reader-reads-arabic-close"
      contentStyle={{ backgroundColor: colors.paper }}
    >
      <AppText variant="title1" color="heading" accessibilityRole="header">
        {t('pages.readsArabic.title')}
      </AppText>
      <AppText variant="subhead" color="inkSecondary" style={styles.lead}>
        {t('pages.readsArabic.text')}
      </AppText>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t('pages.readsArabic.title')}
        style={[styles.list, { backgroundColor: colors.card, boxShadow: cardShadow }]}
        testID="reader-reads-arabic-answers"
      >
        {READS_ARABIC_ANSWERS.map((answer, index) => (
          <ReadsArabicRow
            key={answer}
            answer={answer}
            isChosen={chosen === answer}
            hasDivider={index > 0}
            onPress={() => onChoose(answer)}
            testID={`reader-reads-arabic-${answer}`}
          />
        ))}
      </View>
      <AppText variant="footnote" color="inkSecondary" align="center" style={styles.foot}>
        {t('readsArabic.foot')}
      </AppText>
    </DismissibleSheet>
  );
}

const styles = StyleSheet.create({
  lead: { marginTop: spacing.xs },
  list: { marginTop: spacing.md, borderRadius: radius.m, overflow: 'hidden' },
  foot: { marginTop: spacing.md },
});
