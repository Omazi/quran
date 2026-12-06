import { useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { quranStructure } from '@/data/quran';
import { useGenderedTranslation } from '@/features/gender';
import type { StageRoom } from '@/features/garden';
import {
  ActionButton,
  AppText,
  glassTones,
  layout,
  memorialShapes,
  PartsRing,
  ProgressThread,
  QuranText,
  radius,
  spacing,
  useColorValues,
} from '@/ui';

import {
  Blessing,
  Emblem,
  MemorialBar,
  MemorialCard,
  MemorialScene,
  TodayChip,
} from './memorial-kit';
import type { KhatmaModel } from './memorial-model';
import { useMemorialSky } from './memorial-sky';
import { TAQABBAL } from './quotes';
import { useQuoteTexts } from './use-quotes';

const BOOK = { ios: 'book', android: 'menu_book' } as const;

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
 * 4 and 5. The shared khatma, award redesign (ui-award `memorial`, approved on 30 November 2026;
 * D94): the garden under the still twilight, inside the ring of the thirty juz (gold read, water
 * held by a relative, a faint line free), the counts written under it; the name in the display
 * serif with the formula in gold. Below, the glass sheet with my part only: its thread, « Lire ma
 * part », and « Voir qui lit quoi ». No ranking, no streak, no number that presses (the mockup's
 * rules). 8. Once the 30 juz are read, the completion in its place.
 */
export function MemorialKhatmaScreen(props: MemorialKhatmaScreenProps) {
  const { t } = useGenderedTranslation('memorial');
  const sky = useMemorialSky('twilight');
  const { width } = useWindowDimensions();
  const { model, isExample } = props;
  const isComplete = model.completion !== null;
  const diameter = Math.min(width * memorialShapes.sceneRingShare, memorialShapes.sceneRingMost);
  const [ringTop, setRingTop] = useState<number | null>(null);
  // The garden stands inside the ring: the room of an island 79 % of the ring wide.
  const room = useMemo<StageRoom | null>(() => {
    if (ringTop === null) return null;
    const island = diameter * memorialShapes.sceneGardenShare * ISLAND_HEIGHT_SHARE;
    const centre = ringTop + diameter / 2;
    const half = island / 2 + STAGE_INSET;
    return { top: centre - half, bottom: centre + half };
  }, [ringTop, diameter]);
  return (
    <MemorialScene sky={sky} gardenStep={model.gardenStep} room={room} testID="memorial-khatma">
      <MemorialBar appearance={sky.appearance} />
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.fill}>
        <KhatmaHeader model={model} isExample={isExample} appearance={sky.appearance} />
        <View
          style={styles.ringRoom}
          onLayout={(event) => setRingTop(event.nativeEvent.layout.y)}
          testID="memorial-ring-room"
        >
          {isComplete ? (
            <View style={{ height: diameter }} />
          ) : (
            <>
              <PartsRing
                parts={model.ring}
                size="scene"
                diameter={diameter}
                accessibilityLabel={t('khatma.ringLabel', { name: model.name })}
                accessibilityValue={t('khatma.progress', { done: model.juzDone })}
                testID="memorial-ring"
              />
              <Legend ring={model.ring} />
            </>
          )}
        </View>
        <View style={styles.fill} />
        <MemorialCard appearance={sky.appearance} testID="memorial-khatma-card">
          {isComplete ? <CompletionCard {...props} /> : <KhatmaCard {...props} />}
        </MemorialCard>
      </SafeAreaView>
    </MemorialScene>
  );
}

/**
 * The island's height for its width (the garden pictures are 1.3 times wider than high), and the
 * 16 points the stage keeps around it (`stageFrameFor`).
 */
const ISLAND_HEIGHT_SHARE = 0.77;
const STAGE_INSET = 16;

/**
 * The kicker, the name in the display serif, the formula in gold, then, when someone read today,
 * the glass chip of their faces and the first one's news (owner's choice, D97: back from before
 * D94), centred under the formula like the rest of the head. It is absent when nobody read.
 */
function KhatmaHeader({
  model,
  isExample,
  appearance,
}: {
  model: KhatmaModel;
  isExample: boolean;
  appearance: 'light' | 'dark';
}) {
  const { t } = useGenderedTranslation('memorial');
  const colors = useColorValues();
  return (
    <View style={styles.header}>
      <View style={styles.kicker}>
        <AppText variant="footnote" color="heading">
          {t('khatma.kicker')}
        </AppText>
        {isExample ? (
          <View style={[styles.example, { backgroundColor: colors.glassWell }]}>
            <AppText variant="caption" color="heading">
              {t('example')}
            </AppText>
          </View>
        ) : null}
      </View>
      <AppText variant="display" color="heading" align="center" accessibilityRole="header">
        {model.name}
      </AppText>
      <Blessing gender={model.gender} align="center" />
      {model.readToday.length > 0 ? (
        <View style={styles.today}>
          <TodayChip people={model.readToday} appearance={appearance} />
        </View>
      ) : null}
    </View>
  );
}

/**
 * Lu 12 · En cours 9 · Libre 9: the ring in numbers, never colour alone. The ring draws every part
 * being read alike, mine included, so its legend does not say « by a relative » (bug 12 of the
 * review of 6 December 2026; the grid of choice names « Toi » apart).
 */
function Legend({ ring }: { ring: KhatmaModel['ring'] }) {
  const { t } = useGenderedTranslation('memorial');
  const colors = useColorValues();
  const count = (status: 'done' | 'reading' | 'free') =>
    ring.filter((part) => part.status === status).length;
  const done = count('done');
  const taken = count('reading');
  const free = count('free');
  const items = [
    { key: 'done', text: t('khatma.legendDone', { count: done }), colour: colors.goldLight },
    { key: 'taken', text: t('khatma.legendTaken', { count: taken }), colour: colors.waterLight },
    { key: 'free', text: t('khatma.legendFree', { count: free }), colour: glassTones.night.rim },
  ];
  return (
    <View
      accessible
      accessibilityLabel={t('khatma.legendLabel', { done, taken, free })}
      style={styles.legend}
      testID="memorial-legend"
    >
      {items.map((item) => (
        <View key={item.key} style={styles.legendItem}>
          <View style={[styles.legendBar, { backgroundColor: item.colour }]} />
          <AppText variant="footnote" color="heading">
            {item.text}
          </AppText>
        </View>
      ))}
    </View>
  );
}

function KhatmaCard({ model, onOpenGrid, onRead, onDuas }: MemorialKhatmaScreenProps) {
  const { t } = useGenderedTranslation('memorial');
  const part = model.myPart;
  return (
    <View style={styles.card}>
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
        <AppText variant="body" color="muted">
          {model.holdsAPart ? t('khatma.partsDone') : t('khatma.noPart', { context: model.gender })}
        </AppText>
      )}
      {part !== null ? (
        <ActionButton
          label={t('khatma.read')}
          symbol={BOOK}
          onPress={() => onRead(part.nextPage)}
          testID="memorial-khatma-read"
        />
      ) : model.hasFreePart ? (
        <ActionButton
          label={t('khatma.choose')}
          onPress={onOpenGrid}
          testID="memorial-khatma-choose"
        />
      ) : null}
      <View style={styles.quiet}>
        <ActionButton
          variant="plain"
          isCompact
          label={t('khatma.openGrid')}
          onPress={onOpenGrid}
          grows
          testID="memorial-khatma-summary"
        />
        <ActionButton
          variant="plain"
          isCompact
          label={t('khatma.duas')}
          onPress={onDuas}
          grows
          testID="memorial-khatma-duas"
        />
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
  // Under the bar, centred (`.memo .head`).
  header: {
    alignItems: 'center',
    paddingTop: spacing.xxl,
    paddingHorizontal: spacing.lg,
    rowGap: spacing.xs,
  },
  kicker: { flexDirection: 'row', alignItems: 'center', columnGap: spacing.sm },
  example: {
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm - spacing.xs / 2,
    paddingVertical: spacing.xs / 4,
  },
  today: { marginTop: spacing.sm },
  ringRoom: { alignItems: 'center', marginTop: spacing.md, rowGap: spacing.md },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: spacing.md + spacing.xs / 2,
    rowGap: spacing.xs,
    paddingHorizontal: spacing.lg,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: spacing.xs + spacing.xs / 2,
  },
  legendBar: {
    width: memorialShapes.legendBar.width,
    height: memorialShapes.legendBar.height,
    borderRadius: radius.full,
  },
  card: { rowGap: spacing.md - spacing.xs / 2 },
  part: { rowGap: spacing.sm + spacing.xs / 2 },
  partRow: { flexDirection: 'row', alignItems: 'baseline', columnGap: spacing.sm },
  quiet: { flexDirection: 'row', columnGap: spacing.sm, marginTop: -spacing.xs },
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
