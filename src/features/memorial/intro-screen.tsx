import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { quranStructure } from '@/data/quran';
import { useGenderedTranslation } from '@/features/gender';
import {
  ActionButton,
  AppText,
  GradientBackdrop,
  Icon,
  memorialShapes,
  QuranText,
  spacing,
  type IconSymbol,
} from '@/ui';

import { MemorialBar, MemorialScene, useGardenRoom } from './memorial-kit';
import { useMemorialSky } from './memorial-sky';
import { INNA_LILLAH } from './quotes';
import { useQuoteTexts } from './use-quotes';

/** The garden of the presentation: a garden well grown, as the mockup shows it (step 30). */
const INTRO_GARDEN_STEP = 30;

const POINTS: readonly { key: string; symbol: IconSymbol }[] = [
  { key: 'intro.share', symbol: { ios: 'person.2', android: 'group' } },
  { key: 'intro.garden', symbol: { ios: 'leaf', android: 'eco' } },
  { key: 'intro.duas', symbol: { ios: 'book', android: 'menu_book' } },
];

/**
 * 1. « Lire pour un défunt » (mockup screen 2, `02-ce-que-c-est`): a garden of remembrance at dawn,
 * the verse « إِنَّا لِلَّهِ وَإِنَّآ إِلَيۡهِ رَٰجِعُونَ » in gold with its reference, the title, what it is
 * in one sentence, three lines and « Commencer ». The meaning of the verse is not shown until it is
 * validated (D59).
 */
export function MemorialIntroScreen({ onStart }: { onStart: () => void }) {
  const { t, i18n } = useGenderedTranslation('memorial');
  const sky = useMemorialSky();
  const quotes = useQuoteTexts([INNA_LILLAH]);
  const { room, onHeaderLayout, onCardLayout } = useGardenRoom();
  const info = quranStructure.surah(INNA_LILLAH.surah);
  const surah = i18n.language === 'ar' ? info.nameArabic : info.nameTransliterated;
  return (
    <MemorialScene sky={sky} gardenStep={INTRO_GARDEN_STEP} room={room} testID="memorial-intro">
      <MemorialBar appearance={sky.appearance} />
      <GradientBackdrop name="memorialFade" style={styles.fade} />
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.fill}>
        <View style={styles.header} onLayout={onHeaderLayout} />
        <ScrollView
          style={styles.fill}
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.text} onLayout={onCardLayout}>
            {quotes.status === 'ready' ? (
              <View style={styles.verse}>
                <QuranText
                  runs={[{ text: quotes.textOf(INNA_LILLAH) }]}
                  variant="memorialIntroVerse"
                  tone="ornament"
                  testID="memorial-intro-verse"
                />
              </View>
            ) : null}
            <AppText variant="footnote" color="muted" align="center">
              {t('referenceExtract', { surah, verse: INNA_LILLAH.verse })}
            </AppText>
            <AppText variant="largeTitle" color="heading" align="center" style={styles.title}>
              {t('intro.title')}
            </AppText>
            <AppText variant="body" color="memorialSoftInk" align="center" style={styles.lead}>
              {t('intro.text')}
            </AppText>
            <View style={styles.points}>
              {POINTS.map((point) => (
                <View key={point.key} style={styles.point}>
                  <Icon symbol={point.symbol} textStyle="title3" color="ornament" />
                  <AppText variant="body" color="heading" style={styles.pointText}>
                    {t(point.key)}
                  </AppText>
                </View>
              ))}
            </View>
            <View style={styles.action}>
              <ActionButton
                label={t('intro.start')}
                onPress={onStart}
                testID="memorial-intro-start"
              />
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </MemorialScene>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  fade: { position: 'absolute', start: 0, end: 0, bottom: 0, height: memorialShapes.introFade },
  header: { height: spacing.xxl },
  scroll: { flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: spacing.lg },
  text: { paddingBottom: spacing.sm, rowGap: spacing.xs },
  verse: { paddingBottom: memorialShapes.verseFoot },
  title: { marginTop: spacing.md },
  lead: { marginHorizontal: spacing.xs },
  points: {
    marginTop: spacing.md,
    marginHorizontal: spacing.sm,
    rowGap: memorialShapes.pointRowGap,
  },
  point: { flexDirection: 'row', alignItems: 'center', columnGap: memorialShapes.pointGap },
  pointText: { flex: 1 },
  action: { marginTop: spacing.lg - spacing.xs / 2 },
});
