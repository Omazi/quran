import { StyleSheet, Text, View } from 'react-native';

import { useGenderedTranslation } from '@/features/gender';
// Deep import: the home feature's index imports the reader; the sheet is a leaf piece of it.
import { DismissibleSheet } from '@/features/home/dismissible-sheet';
import {
  ActionButton,
  AppText,
  fontFamily,
  layout,
  quranDisplayText,
  radius,
  spacing,
  quranTextStyles,
  useColorValues,
  useQuranInkRoom,
  type IconSymbol,
} from '@/ui';

import type { RecitationRecap } from './follow-model';

const MICROPHONE_SYMBOL: IconSymbol = { ios: 'mic.fill', android: 'mic' };

export interface RecitationRecapSheetProps {
  recap: RecitationRecap;
  /** Starts the voice again from the first word to review. */
  onReview: () => void;
  onDone: () => void;
}

/**
 * « Récitation terminée » (ui-award `voice-done`, D91): once a recitation ends, a short sheet says
 * what it gave — the words recited, the words to review in red, the minutes — then names each word
 * to review in the Quran's script, and offers to say them again. A sheet for a short task that
 * ends with a choice (sheets.md › Best practices: a sheet for a scoped task, with a grabber and a
 * clear way out); its figures are text, not colour alone (accessibility.md › Vision); VoiceOver
 * hears the three figures as one sentence. Without words to review, « Terminé » is the one action.
 */
export function RecitationRecapSheet({ recap, onReview, onDone }: RecitationRecapSheetProps) {
  const { t } = useGenderedTranslation('reader');
  const values = useColorValues();
  const review = recap.toReview.length;
  // Room for the signs above and under the words in the Quran font (ink-centre.ts).
  const { fontSize, lineHeight, ramp } = quranTextStyles.reviewWord;
  const wordRoom = useQuranInkRoom(fontSize, lineHeight);
  const spoken = t('recap.spoken', {
    said: t('recap.saidSpoken', { count: recap.wordsSaid }),
    review: t('recap.reviewSpoken', { count: review }),
    minutes: t('recap.minutesSpoken', { count: recap.minutes }),
  });
  return (
    <DismissibleSheet
      onDismiss={onDone}
      closeLabel={t('recap.done')}
      testID="reader-recap"
      closeTestID="reader-recap-close"
      contentStyle={styles.sheet}
    >
      <AppText variant="title1" color="heading" accessibilityRole="header">
        {t('recap.title')}
      </AppText>
      <View
        style={styles.figures}
        accessible
        accessibilityLabel={spoken}
        testID="reader-recap-figures"
      >
        <Figure value={recap.wordsSaid} label={t('recap.wordsSaid', { count: recap.wordsSaid })} />
        <View style={[styles.divider, { backgroundColor: values.hairlineStrong }]} />
        <Figure
          value={review}
          label={t('recap.toReview')}
          tone={review > 0 ? 'miss' : 'ink'}
          testID="reader-recap-review-count"
        />
        <View style={[styles.divider, { backgroundColor: values.hairlineStrong }]} />
        <Figure value={recap.minutes} label={t('recap.minutes', { count: recap.minutes })} />
      </View>
      {review > 0 ? (
        <View style={styles.list}>
          <AppText variant="footnoteEmphasized" color="ink2" accessibilityRole="header">
            {t('recap.listTitle')}
          </AppText>
          <View style={styles.words} testID="reader-recap-words">
            {recap.toReview.map((word) => (
              <View
                key={`${word.surah}:${word.verse}:${word.word}`}
                accessible
                accessibilityLabel={t('recap.wordSpoken', { word: word.text })}
                accessibilityLanguage="ar"
                style={[styles.word, { backgroundColor: values.followMissFill }]}
              >
                {/* The word exactly as the data writes it, through the Quran font's display. */}
                <Text
                  dynamicTypeRamp={ramp}
                  style={[
                    styles.quranWord,
                    wordRoom,
                    { fontSize, lineHeight, color: values.followMiss },
                  ]}
                  testID={`reader-recap-word-${word.surah}:${word.verse}:${word.word}`}
                >
                  {quranDisplayText(word.text)}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : (
        <AppText variant="subhead" color="ink2" testID="reader-recap-none">
          {t('recap.none')}
        </AppText>
      )}
      <View style={styles.actions}>
        {review > 0 ? (
          <>
            <ActionButton
              symbol={MICROPHONE_SYMBOL}
              label={t('recap.review', { count: review })}
              onPress={onReview}
              testID="reader-recap-review"
            />
            <ActionButton
              variant="plain"
              label={t('recap.done')}
              onPress={onDone}
              testID="reader-recap-done"
            />
          </>
        ) : (
          <ActionButton label={t('recap.done')} onPress={onDone} testID="reader-recap-done" />
        )}
      </View>
    </DismissibleSheet>
  );
}

function Figure({
  value,
  label,
  tone = 'ink',
  testID,
}: {
  value: number;
  label: string;
  tone?: 'ink' | 'miss';
  testID?: string;
}) {
  const values = useColorValues();
  return (
    <View style={styles.figure}>
      <AppText
        variant="title1"
        align="center"
        style={tone === 'miss' ? { color: values.followMiss } : undefined}
        color="heading"
        testID={testID}
      >
        {value}
      </AppText>
      <AppText variant="footnote" color="ink2" align="center">
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { rowGap: spacing.md },
  figures: { flexDirection: 'row', alignItems: 'stretch', paddingVertical: spacing.xs },
  figure: { flex: 1, alignItems: 'center', rowGap: spacing.xs / 2 },
  divider: { width: StyleSheet.hairlineWidth, marginVertical: spacing.sm },
  list: { rowGap: spacing.sm },
  words: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  word: {
    minHeight: layout.touchTarget + spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.m,
    justifyContent: 'center',
  },
  quranWord: { fontFamily: fontFamily.quran, writingDirection: 'rtl' },
  actions: { rowGap: spacing.xs, marginTop: spacing.xs },
});
