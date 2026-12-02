import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { quranStructure } from '@/data/quran';
import { MemorialRefusalError } from '@/domain/memorial';
import { useGenderedTranslation } from '@/features/gender';
import { arabicIndicDigits } from '@/features/reader/arabic-digits';
import {
  ActionButton,
  AppText,
  Icon,
  layout,
  memorialShapes,
  PartTile,
  radius,
  SegmentedChoice,
  spacing,
  useAppearance,
  useColorValues,
  useElevation,
  type ChoiceOption,
} from '@/ui';

import { MemorialBar } from './memorial-kit';
import { firstFreeCell, type CellModel, type GridMode } from './memorial-model';

export interface MemorialChooseScreenProps {
  /** The cells of each mode, from `gridModel`. */
  cellsOf: (mode: GridMode) => readonly CellModel[];
  /** A khatma of the demonstration: « Exemple » beside the title (D33). */
  isExample?: boolean;
  /** Takes a part; throws `MemorialRefusalError` when it was taken meanwhile. */
  onTake: (mode: GridMode, number: number) => void;
  /** Opens the reader at the first page of the part just taken. */
  onRead: (page: number) => void;
  onLater: () => void;
}

/**
 * 3. « Choisis ta part », award redesign (ui-award `memorial-choose`, approved on 30 November
 * 2026; D94): on the paper (one chooses here: direction.md, « La matière »), the 30 juz in six
 * columns of square cells of 50 points (collections.md › Best practices: the standard grid), or
 * the 60 hizb, switched by the system's segmented control (segmented-controls.md › Mobile: closely
 * related views; kept from D59); a legend under the grid that names the four looks; and at the
 * bottom the part chosen, described in clear before one commits: « Juz 23, de Ya-Sin, page 442 à
 * 461 », « Je le lis ». Once taken: « Le juz 23 est à toi », « Lire maintenant ».
 */
export function MemorialChooseScreen({
  cellsOf,
  isExample = false,
  onTake,
  onRead,
  onLater,
}: MemorialChooseScreenProps) {
  const { t, i18n } = useGenderedTranslation('memorial');
  const colors = useColorValues();
  const sheetShadow = useElevation('sheet');
  const [mode, setMode] = useState<GridMode>('juz');
  const cells = useMemo(() => cellsOf(mode), [cellsOf, mode]);
  const [selected, setSelected] = useState<number | null>(() => firstFreeCell(cellsOf('juz')));
  const [taken, setTaken] = useState<{ mode: GridMode; number: number; page: number } | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  const options: readonly ChoiceOption<GridMode>[] = [
    { value: 'juz', label: t('choose.juz') },
    { value: 'hizb', label: t('choose.hizb') },
  ];
  const chosen = cells.find((cell) => cell.number === selected) ?? null;
  const partName = (cell: { kind: GridMode; number: number }) =>
    t('choose.part', { context: cell.kind, number: cell.number });
  const surahOf = (page: number) => {
    const info = quranStructure.surah(quranStructure.firstVerseOfPage(page).surah);
    return i18n.language === 'ar' ? info.nameArabic : info.nameTransliterated;
  };
  const labelOf = (cell: CellModel) => {
    const part = partName(cell);
    const names = cell.readers
      .map((reader) => (reader.isSelf ? t('self.you') : reader.name))
      .join(', ');
    if (cell.readers.length === 0) return t('choose.cellFree', { part });
    if (cell.status === 'done') return t('choose.cellDone', { part, names });
    if (cell.isPartlyFree) return t('choose.cellPartly', { part, names });
    return t('choose.cellReading', { part, names, read: cell.pagesRead, count: cell.pageCount });
  };
  const take = () => {
    if (chosen === null) return;
    try {
      onTake(mode, chosen.number);
      setTaken({ mode, number: chosen.number, page: chosen.firstPage });
      setRefusal(null);
    } catch (caught) {
      if (!(caught instanceof MemorialRefusalError)) throw caught;
      setRefusal(t('choose.refused'));
    }
  };
  const columns = memorialShapes.gridColumns;
  const rows: CellModel[][] = [];
  for (let index = 0; index < cells.length; index += columns) {
    rows.push(cells.slice(index, index + columns));
  }
  const legend = [
    {
      key: 'done',
      label: t('choose.legendDone'),
      look: {
        backgroundColor: colors.goldB,
        backgroundImage: `linear-gradient(160deg, ${colors.goldA}, ${colors.goldB})`,
      },
    },
    { key: 'taken', label: t('choose.legendTaken'), look: { backgroundColor: colors.waterLight } },
    { key: 'mine', label: t('choose.mine'), look: { backgroundColor: colors.action } },
    {
      key: 'free',
      label: t('choose.free'),
      look: {
        backgroundColor: colors.card,
        borderColor: colors.hairlineStrong,
        borderWidth: memorialShapes.freeEdge,
      },
    },
  ];
  return (
    <View style={[styles.fill, { backgroundColor: colors.canvas }]} testID="memorial-choose">
      <MemorialBar appearance={useAppearance()} />
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.fill}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.titleRow}>
            <AppText
              variant="title1"
              color="heading"
              accessibilityRole="header"
              style={styles.title}
            >
              {t('choose.title')}
            </AppText>
            {isExample ? (
              <View style={[styles.example, { backgroundColor: colors.exampleChip }]}>
                <AppText variant="caption" color="dateLabel">
                  {t('example')}
                </AppText>
              </View>
            ) : null}
          </View>
          <AppText variant="subhead" color="muted" style={styles.subtitle}>
            {t('choose.subtitle', { context: mode })}
          </AppText>
          <View style={styles.segment}>
            <SegmentedChoice
              label={t('choose.modeLabel')}
              options={options}
              value={mode}
              onChange={(next) => {
                setMode(next);
                setSelected(firstFreeCell(cellsOf(next)));
                setTaken(null);
              }}
              testID="memorial-choose-mode"
            />
          </View>
          <View style={styles.grid} testID="memorial-grid">
            {rows.map((row, rowIndex) => (
              <View key={rowIndex} style={styles.row}>
                {row.map((cell) => {
                  const isMine =
                    (taken !== null && taken.mode === cell.kind && taken.number === cell.number) ||
                    (cell.readers.some((reader) => reader.isSelf) && cell.status !== 'done');
                  return (
                    <PartTile
                      key={cell.number}
                      number={
                        i18n.language === 'ar'
                          ? arabicIndicDigits(cell.number)
                          : String(cell.number)
                      }
                      status={cell.status}
                      readers={cell.readers.map((reader) => reader.avatar)}
                      fraction={cell.fraction}
                      freeLabel={t('choose.free')}
                      mineLabel={t('choose.mine')}
                      isSelected={!isMine && selected === cell.number && taken === null}
                      isMine={isMine}
                      accessibilityLabel={labelOf(cell)}
                      onPress={
                        cell.canTake && taken === null
                          ? () => {
                              setSelected(cell.number);
                              setRefusal(null);
                            }
                          : null
                      }
                      testID={`memorial-cell-${cell.number}`}
                    />
                  );
                })}
                {Array.from({ length: columns - row.length }, (_, index) => (
                  <View key={`gap-${index}`} style={styles.gap} />
                ))}
              </View>
            ))}
          </View>
          <View style={styles.legend} testID="memorial-choose-legend">
            {legend.map((item) => (
              <View key={item.key} style={styles.legendItem}>
                <View style={[styles.swatch, item.look]} />
                <AppText variant="footnote" color="muted">
                  {item.label}
                </AppText>
              </View>
            ))}
          </View>
        </ScrollView>
        <SafeAreaView
          edges={['bottom']}
          style={[styles.sheet, { backgroundColor: colors.canvas, boxShadow: sheetShadow }]}
          testID="memorial-choose-card"
        >
          {taken !== null ? (
            <View style={styles.cardColumn}>
              <View style={styles.cardRow}>
                <Icon
                  symbol={{ ios: 'checkmark', android: 'check' }}
                  textStyle="title2"
                  color="actionTint"
                />
                <View style={styles.fill}>
                  <AppText variant="title2" color="heading">
                    {t('choose.taken', { context: taken.mode, number: taken.number })}
                  </AppText>
                  <AppText variant="subhead" color="muted">
                    {t('choose.takenText')}
                  </AppText>
                </View>
              </View>
              <View style={styles.cardRow}>
                <ActionButton
                  variant="tonal"
                  label={t('choose.later')}
                  onPress={onLater}
                  grows
                  testID="memorial-choose-later"
                />
                <ActionButton
                  label={t('choose.readNow')}
                  onPress={() => onRead(taken.page)}
                  grows
                  testID="memorial-choose-read"
                />
              </View>
            </View>
          ) : chosen === null ? (
            <AppText variant="body" color="muted">
              {t('choose.allTaken')}
            </AppText>
          ) : (
            <View style={styles.cardColumn}>
              <View>
                <AppText variant="title2" color="heading">
                  {partName(chosen)}
                </AppText>
                <AppText variant="subhead" color="muted">
                  {t('choose.range', {
                    surah: surahOf(chosen.firstPage),
                    first: chosen.firstPage,
                    last: chosen.lastPage,
                  })}
                </AppText>
              </View>
              <ActionButton
                label={t('choose.take')}
                accessibilityLabel={t('choose.takeLabel', { part: partName(chosen) })}
                onPress={take}
                testID="memorial-choose-take"
              />
              {refusal === null ? null : (
                <AppText variant="footnote" color="destructiveText">
                  {refusal}
                </AppText>
              )}
            </View>
          )}
        </SafeAreaView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: {
    paddingHorizontal: layout.screenMargin,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.lg,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: spacing.sm,
  },
  title: { flexShrink: 1 },
  example: {
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm - spacing.xs / 2,
    paddingVertical: spacing.xs / 4,
  },
  subtitle: { marginTop: spacing.xs },
  segment: { marginTop: spacing.md, marginBottom: spacing.md },
  grid: { rowGap: memorialShapes.cellGap },
  row: { flexDirection: 'row', columnGap: memorialShapes.cellGap },
  gap: { flex: 1 },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.md,
    rowGap: spacing.sm,
    marginTop: spacing.md,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: spacing.xs + spacing.xs / 2,
  },
  swatch: {
    width: memorialShapes.legendSquare,
    height: memorialShapes.legendSquare,
    borderRadius: spacing.xs + spacing.xs / 4,
  },
  // The part chosen, at the bottom (`.sheet`): the page's paper lifted by its shadow.
  sheet: {
    borderTopStartRadius: radius.l,
    borderTopEndRadius: radius.l,
    paddingTop: spacing.lg,
    paddingHorizontal: layout.screenMargin,
    paddingBottom: spacing.sm,
  },
  cardColumn: { rowGap: spacing.md },
  cardRow: { flexDirection: 'row', alignItems: 'center', columnGap: layout.controlGap },
});
