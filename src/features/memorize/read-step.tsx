import { StyleSheet, View } from 'react-native';

import { useGenderedTranslation } from '@/features/gender';
import { ActionButton, AppText, QuranText, Screen, layout, spacing } from '@/ui';

import { Cartouche, TopBar } from './parts';
import type { SurahTexts } from './use-surah-texts';

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const arabicNumber = (n: number) => String(n).replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)] ?? d);

/** Step 1: the surah, as the reader shows it, then "C'est lu". */
export function ReadStep({
  title,
  texts,
  onDone,
  onLeave,
}: {
  title: string;
  texts: SurahTexts;
  onDone: () => void;
  onLeave: () => void;
}) {
  const { t } = useGenderedTranslation('memorize');
  const runs = texts.uthmani.verses.flatMap((verse, index) => [
    { text: verse },
    { text: `۝${arabicNumber(index + 1)}`, isVerseMark: true },
  ]);
  return (
    <Screen background="paper" scroll testID="memorize-read">
      <TopBar
        title={t('steps.read')}
        subtitle={title}
        kind="close"
        label={t('close')}
        onLeave={onLeave}
      />
      <View style={styles.content}>
        <Cartouche surah={texts.uthmani.surah} />
        <AppText variant="subhead" color="inkSecondary" align="center">
          {t('read.prompt')}
        </AppText>
        <QuranText runs={runs} variant="verse" />
        <ActionButton label={t('read.done')} onPress={onDone} testID="memorize-read-done" />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingHorizontal: layout.screenMargin, paddingBottom: spacing.xl },
});
