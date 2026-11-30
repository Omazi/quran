import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { quranStructure } from '@/data/quran';
import { useGenderedTranslation } from '@/features/gender';
import {
  ActionButton,
  AppText,
  Icon,
  layout,
  memorialShapes,
  PartsRing,
  QuranText,
  spacing,
  stateOpacity,
  useColorValues,
  ProgressThread,
} from '@/ui';

import {
  Blessing,
  Emblem,
  MemorialBar,
  MemorialCard,
  MemorialScene,
  TodayChip,
  useGardenRoom,
} from './memorial-kit';
import type { KhatmaModel } from './memorial-model';
import { useMemorialSky } from './memorial-sky';
import { TAQABBAL } from './quotes';
import { useQuoteTexts } from './use-quotes';

const BOOK = { ios: 'book', android: 'menu_book' } as const;
const CHEVRON = { ios: 'chevron.forward', android: 'chevron_right' } as const;
/** The « Douas » button beside « Lire ma part » takes this share of its width (`flex: .72`). */
const DUAS_SHARE = 0.72;

export interface MemorialKhatmaScreenProps {
  model: KhatmaModel;
  /** A khatma of the demonstration: the kicker says « Exemple » (D33). */
  isExample: boolean;
  onOpenGrid: () => void;
  onRead: (page: number) => void;
  onDuas: () => void;
  onStartAnother: () => void;
}

/**
 * 4 and 5. The shared khatma (mockup `11-son-jardin-aube`, `12-son-jardin-nuit`): the garden full
 * screen under the sky of the hour, the name in the titles' serif with the formula in gold, who read
 * today; the glass card with the ring of the 30 juz, « 4 juz sur 30 », the pages and the relatives,
 * my part and its thread, « Lire ma part » and « Douas ». No ranking, no streak, no number that
 * presses (the mockup's rules). 8. Once the 30 juz are read, the completion in its place.
 */
export function MemorialKhatmaScreen(props: MemorialKhatmaScreenProps) {
  const sky = useMemorialSky();
  const { room, onHeaderLayout, onCardLayout } = useGardenRoom();
  const { model, isExample } = props;
  const isComplete = model.completion !== null;
  return (
    <MemorialScene sky={sky} gardenStep={model.gardenStep} room={room} testID="memorial-khatma">
      <MemorialBar appearance={sky.appearance} />
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.fill}>
        {isComplete ? (
          <View style={styles.completeHeader} onLayout={onHeaderLayout} />
        ) : (
          <KhatmaHeader
            model={model}
            isExample={isExample}
            appearance={sky.appearance}
            onLayout={onHeaderLayout}
          />
        )}
        <View style={styles.fill} />
        <MemorialCard
          appearance={sky.appearance}
          onLayout={onCardLayout}
          testID="memorial-khatma-card"
        >
          {isComplete ? <CompletionCard {...props} /> : <KhatmaCard {...props} />}
        </MemorialCard>
      </SafeAreaView>
    </MemorialScene>
  );
}

function KhatmaHeader({
  model,
  isExample,
  appearance,
  onLayout,
}: {
  model: KhatmaModel;
  isExample: boolean;
  appearance: 'light' | 'dark';
  onLayout: Parameters<typeof View>[0]['onLayout'];
}) {
  const { t } = useGenderedTranslation('memorial');
  return (
    <View style={styles.header} onLayout={onLayout}>
      <AppText variant="subhead" color="muted">
        {isExample ? `${t('khatma.kicker')} · ${t('example')}` : t('khatma.kicker')}
      </AppText>
      <View style={styles.nameRow}>
        <AppText variant="memorialName" color="heading" accessibilityRole="header">
          {model.name}
        </AppText>
        <Blessing gender={model.gender} align="start" />
      </View>
      <View style={styles.chip}>
        <TodayChip people={model.readToday} appearance={appearance} />
      </View>
    </View>
  );
}

function KhatmaCard({ model, onOpenGrid, onRead, onDuas }: MemorialKhatmaScreenProps) {
  const { t } = useGenderedTranslation('memorial');
  const colors = useColorValues();
  const progress = t('khatma.progress', { done: model.juzDone });
  const part = model.myPart;
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${progress}, ${t('khatma.detail', { pages: model.pagesRead, count: model.relatives })}`}
        accessibilityHint={t('khatma.openGrid')}
        onPress={onOpenGrid}
        style={({ pressed }) => [styles.summary, pressed && styles.pressed]}
        testID="memorial-khatma-summary"
      >
        <PartsRing
          parts={model.ring}
          size="card"
          accessibilityLabel={t('khatma.ringLabel', { name: model.name })}
          accessibilityValue={progress}
        >
          <Emblem />
        </PartsRing>
        <View style={styles.fill}>
          <AppText variant="title2" color="heading">
            {progress}
          </AppText>
          <AppText variant="subhead" color="muted">
            {t('khatma.detail', { pages: model.pagesRead, count: model.relatives })}
          </AppText>
        </View>
        <Icon symbol={CHEVRON} textStyle="subhead" tint={colors.muted} />
      </Pressable>
      <View style={[styles.separator, { backgroundColor: colors.glassDivider }]} />
      {part !== null ? (
        <View style={styles.part}>
          <View style={styles.partRow}>
            <AppText variant="headline" color="heading" style={styles.fill}>
              {t('khatma.myPart', { context: part.kind, number: part.number })}
            </AppText>
            <AppText variant="subhead" color="muted">
              {t('khatma.myPages', { read: part.pagesRead, count: part.pageCount })}
            </AppText>
          </View>
          <ProgressThread
            value={{
              kind: 'continuous',
              progress: part.pageCount === 0 ? 0 : part.pagesRead / part.pageCount,
            }}
            accessibilityLabel={t('khatma.myPart', { context: part.kind, number: part.number })}
            accessibilityValue={t('khatma.myPages', {
              read: part.pagesRead,
              count: part.pageCount,
            })}
            testID="memorial-my-thread"
          />
        </View>
      ) : (
        <AppText variant="body" color="muted" style={styles.part}>
          {model.holdsAPart ? t('khatma.partsDone') : t('khatma.noPart', { context: model.gender })}
        </AppText>
      )}
      <View style={styles.actions}>
        {part !== null ? (
          <ActionButton
            label={t('khatma.read')}
            symbol={BOOK}
            onPress={() => onRead(part.nextPage)}
            grows
            testID="memorial-khatma-read"
          />
        ) : model.hasFreePart ? (
          <ActionButton
            label={t('khatma.choose')}
            onPress={onOpenGrid}
            grows
            testID="memorial-khatma-choose"
          />
        ) : null}
        <View style={part === null && !model.hasFreePart ? styles.fill : styles.duas}>
          <ActionButton
            variant="glass"
            label={t('khatma.duas')}
            onPress={onDuas}
            testID="memorial-khatma-duas"
          />
        </View>
      </View>
    </View>
  );
}

function CompletionCard({ model, onDuas, onStartAnother }: MemorialKhatmaScreenProps) {
  const { t, i18n } = useGenderedTranslation('memorial');
  const quotes = useQuoteTexts([TAQABBAL]);
  const completion = model.completion;
  if (completion === null) return null;
  const surah = quranStructure.surah(TAQABBAL.surah).nameTransliterated;
  const names = completion.names.map((name) => name ?? t('self.you'));
  const last = names[names.length - 1] ?? '';
  const list =
    names.length > 1 ? t('complete.and', { list: names.slice(0, -1).join(', '), last }) : last;
  return (
    <View style={styles.complete} testID="memorial-complete">
      <PartsRing
        parts={model.ring}
        size="completion"
        accessibilityLabel={t('khatma.ringLabel', { name: model.name })}
        accessibilityValue={t('complete.ringValue')}
      >
        <Emblem textStyle="largeTitle" />
      </PartsRing>
      <AppText variant="title1" color="heading" align="center" style={styles.completeTitle}>
        {t('complete.title')}
      </AppText>
      <AppText variant="subhead" color="muted" align="center">
        {t('complete.text', { name: model.name })}
      </AppText>
      {quotes.status === 'ready' ? (
        <View style={styles.completeVerse}>
          <QuranText
            runs={[{ text: quotes.textOf(TAQABBAL) }]}
            variant="memorialVerse"
            tone="ornament"
          />
        </View>
      ) : null}
      <AppText variant="footnote" color="muted" align="center">
        {t('referenceExtract', {
          surah: i18n.language === 'ar' ? quranStructure.surah(TAQABBAL.surah).nameArabic : surah,
          verse: TAQABBAL.verse,
        })}
      </AppText>
      <AppText variant="footnote" color="muted" align="center" style={styles.names}>
        {t('complete.readers', { names: list, count: completion.days })}
      </AppText>
      <View style={styles.completeActions}>
        <ActionButton label={t('complete.dua')} onPress={onDuas} testID="memorial-complete-dua" />
        <ActionButton
          variant="plain"
          isCompact
          label={t('complete.another', { context: model.gender })}
          onPress={onStartAnother}
          testID="memorial-complete-another"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  pressed: { opacity: stateOpacity.pressed },
  header: { paddingTop: spacing.xxl, paddingHorizontal: spacing.lg },
  completeHeader: { height: spacing.xxl },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    columnGap: layout.controlGap,
  },
  chip: { marginTop: layout.controlGap },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: memorialShapes.pointGap,
    minHeight: layout.touchTarget,
  },
  separator: { height: StyleSheet.hairlineWidth, marginVertical: memorialShapes.pointGap },
  part: { rowGap: spacing.sm + spacing.xs / 2 },
  partRow: { flexDirection: 'row', alignItems: 'baseline', columnGap: spacing.sm },
  actions: {
    flexDirection: 'row',
    columnGap: layout.controlGap,
    marginTop: spacing.md + spacing.xs / 2,
  },
  duas: { flex: DUAS_SHARE },
  complete: { alignItems: 'center' },
  completeTitle: { marginTop: layout.controlGap },
  completeVerse: {
    alignSelf: 'stretch',
    marginTop: spacing.sm,
    paddingBottom: memorialShapes.verseFoot,
  },
  names: { marginTop: memorialShapes.pointGap, marginHorizontal: spacing.xs },
  completeActions: { alignSelf: 'stretch', marginTop: spacing.md, rowGap: spacing.xs / 2 },
});
