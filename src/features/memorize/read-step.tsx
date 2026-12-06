import { StyleSheet, View } from 'react-native';

import { useGenderedTranslation } from '@/features/gender';
import { ActionButton, AppText, QuranText, Screen, layout, quranVerseMark, spacing } from '@/ui';

import { Cartouche, TopBar } from './parts';
import type { SurahTexts } from './use-surah-texts';

/**
 * Step 1: the surah, as the reader shows it, then "C'est lu": the basmala line above the first
 * verse (but in Al-Fatiha and At-Tawba), and each verse ended by the mushaf's mark, the
 * end-of-verse sign with its number in the ornament's gold (D120).
 */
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
    { text: quranVerseMark(index + 1), isVerseMark: true },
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
        {texts.basmala === null ? null : (
          <QuranText
            runs={[{ text: texts.basmala }]}
            variant="verse"
            testID="memorize-read-basmala"
          />
        )}
        <QuranText runs={runs} variant="verse" testID="memorize-read-verses" />
        <ActionButton label={t('read.done')} onPress={onDone} testID="memorize-read-done" />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingHorizontal: layout.screenMargin, paddingBottom: spacing.xl },
});
