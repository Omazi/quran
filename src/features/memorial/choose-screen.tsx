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
  SegmentedChoice,
  spacing,
  type ChoiceOption,
} from '@/ui';

import { MemorialBar, MemorialCard, MemorialScene } from './memorial-kit';
import { firstFreeCell, type CellModel, type GridMode } from './memorial-model';
import { useMemorialSky } from './memorial-sky';

/** How much of the glass's tint lies over the garden behind the grid (the mockup's `veil: .95`). */
const GRID_VEIL = 0.95;
const COLUMNS = 5;

export interface MemorialChooseScreenProps {
  gardenStep: number;
  /** The cells of each mode, from `gridModel`. */
  cellsOf: (mode: GridMode) => readonly CellModel[];
  /** Takes a part; throws `MemorialRefusalError` when it was taken meanwhile. */
  onTake: (mode: GridMode, number: number) => void;
  /** Opens the reader at the first page of the part just taken. */
  onRead: (page: number) => void;
  onLater: () => void;
}

/**
 * 3. « Choisis ta part » (mockup `09-choisir-sa-part` and `10-le-juz-17-est-a-elle`): the 30 juz
 * (or the 60 hizb, switched by the system's segmented control: segmented-controls.md › Mobile,
 * closely related views) in the standard grid of a collection (collections.md › Best practices),
 * each cell saying who reads it and how far, or « Libre »; the chosen part in the glass card at the
 * bottom, with « Je le lis ». Once taken: « Le juz 17 est à toi », « Lire maintenant ».
 */
export function MemorialChooseScreen({
  gardenStep,
  cellsOf,
  onTake,
  onRead,
  onLater,
}: MemorialChooseScreenProps) {
  const { t, i18n } = useGenderedTranslation('memorial');
  const sky = useMemorialSky();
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
  const rows: CellModel[][] = [];
  for (let index = 0; index < cells.length; index += COLUMNS) {
    rows.push(cells.slice(index, index + COLUMNS));
  }
  return (
    <MemorialScene sky={sky} gardenStep={gardenStep} veil={GRID_VEIL} testID="memorial-choose">
      <MemorialBar appearance={sky.appearance} />
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.fill}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <AppText variant="title1" color="heading">
            {t('choose.title')}
          </AppText>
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
                    taken !== null && taken.mode === cell.kind && taken.number === cell.number;
                  return (
                    <PartTile
                      key={cell.number}
                      number={arabicIndicDigits(cell.number)}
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
                {Array.from({ length: COLUMNS - row.length }, (_, index) => (
                  <View key={`gap-${index}`} style={styles.gap} />
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
        <MemorialCard appearance={sky.appearance} testID="memorial-choose-card">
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
                  variant="glass"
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
              <View style={styles.cardRow}>
                <View style={styles.fill}>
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
                  fullWidth={false}
                  testID="memorial-choose-take"
                />
              </View>
              {refusal === null ? null : (
                <AppText variant="footnote" color="destructiveText">
                  {refusal}
                </AppText>
              )}
            </View>
          )}
        </MemorialCard>
      </SafeAreaView>
    </MemorialScene>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { paddingHorizontal: spacing.lg, paddingTop: spacing.xxl, paddingBottom: spacing.md },
  subtitle: { marginTop: spacing.xs },
  segment: { marginTop: spacing.md, marginBottom: spacing.md - spacing.xs / 2 },
  grid: { rowGap: memorialShapes.cellGap },
  row: { flexDirection: 'row', columnGap: memorialShapes.cellGap },
  gap: { flex: 1 },
  cardColumn: { rowGap: spacing.md - spacing.xs / 2 },
  cardRow: { flexDirection: 'row', alignItems: 'center', columnGap: layout.controlGap },
});
