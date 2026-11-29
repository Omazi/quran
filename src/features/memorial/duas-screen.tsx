import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { quranStructure } from '@/data/quran';
import { useGenderedTranslation } from '@/features/gender';
import type { AppLanguage } from '@/i18n/resources';
import { AppText, Card, GradientBackdrop, QuranText, spacing } from '@/ui';

import { GroupLabel, MemorialBar } from './memorial-kit';
import { QURAN_DUAS, shownMeaning } from './quotes';
import { useQuoteTexts } from './use-quotes';

/**
 * 7. « Douas » (mockup `17-douas`): for the person, and for those who went before us, the duas of
 * the Quran on the cream paper of the reader, each in a white card with its reference, read from the
 * app's Quran data. A meaning is shown only once validated (none is yet, D59); the mockup's frames
 * « De la Sunna » wait for sourced texts and are not shown (no unfinished feature is shipped).
 */
export function MemorialDuasScreen({ name }: { name: string }) {
  const { t, i18n } = useGenderedTranslation('memorial');
  const quotes = useQuoteTexts(QURAN_DUAS);
  const language = i18n.language as AppLanguage;
  return (
    <View style={styles.fill} testID="memorial-duas">
      <MemorialBar appearance="light" />
      <GradientBackdrop name="readerPage" style={StyleSheet.absoluteFill} />
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.fill}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <AppText variant="largeTitle" color="heading">
            {t('duas.title')}
          </AppText>
          <AppText variant="subhead" color="muted" style={styles.subtitle}>
            {t('duas.subtitle', { name })}
          </AppText>
          <View style={styles.section}>
            <GroupLabel title={t('duas.fromQuran')} />
          </View>
          {quotes.status === 'loading' ? (
            <AppText variant="subhead" color="muted">
              {t('duas.loading')}
            </AppText>
          ) : quotes.status === 'error' ? (
            <AppText variant="subhead" color="muted">
              {t('duas.failed')}
            </AppText>
          ) : (
            QURAN_DUAS.map((quote) => {
              const meaning = shownMeaning(quote, language);
              const info = quranStructure.surah(quote.surah);
              const surah = language === 'ar' ? info.nameArabic : info.nameTransliterated;
              return (
                <Card key={quote.id} contentGap="xs" testID={`memorial-dua-${quote.id}`}>
                  {quote.headingKey === undefined ? null : (
                    <AppText variant="footnote" color="muted">
                      {t(quote.headingKey)}
                    </AppText>
                  )}
                  <QuranText
                    runs={[{ text: quotes.textOf(quote) }]}
                    variant="memorialVerse"
                    align="start"
                  />
                  <AppText variant="footnote" color="muted">
                    {t(quote.fromWord === undefined ? 'reference' : 'referenceExtract', {
                      surah,
                      verse: quote.verse,
                    })}
                  </AppText>
                  {meaning === null ? null : (
                    <AppText variant="subhead" color="heading">
                      {meaning}
                    </AppText>
                  )}
                </Card>
              );
            })
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xxl,
    rowGap: spacing.md - spacing.xs,
  },
  subtitle: { marginTop: -spacing.xs },
  section: { marginTop: spacing.md },
});
