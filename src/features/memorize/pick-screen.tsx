import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { quranStructure } from '@/data/quran';
import { SURAH_COUNT } from '@/domain/quran';
import { openSteps, stepScoresOf } from '@/domain/memorize';
import { useGenderedTranslation } from '@/features/gender';
import {
  ActionButton,
  AppText,
  Card,
  Icon,
  Screen,
  layout,
  spacing,
  stateOpacity,
  useColors,
  type IconSymbol,
} from '@/ui';

import { MEMORIZE_SCREEN_CONFIG } from './config';
import { surahInProgress } from './memorize-section';
import { OpticalArabic, TopBar } from './parts';
import { useMemorizeProgress } from './progress-store';
import { STEP_COPY } from './steps';

const CHEVRON: IconSymbol = { ios: 'chevron.forward', android: 'chevron_right' };

/** Choose a surah to learn (docs/design/le-prof, shot 01): the one in progress, then short ones, then all. */
export function PickScreen({
  onOpenSurah,
  onLeave,
}: {
  onOpenSurah: (surah: number) => void;
  onLeave: () => void;
}) {
  const { t } = useGenderedTranslation('memorize');
  const { i18n } = useTranslation();
  const colors = useColors();
  const { progress } = useMemorizeProgress();
  const resume = surahInProgress(progress.surahs);
  const isArabic = i18n.language === 'ar';
  const nameOf = (surah: number) => {
    const info = quranStructure.surah(surah);
    return isArabic ? info.nameArabic : info.nameTransliterated;
  };
  const starters = MEMORIZE_SCREEN_CONFIG.starterSurahs;
  const others = Array.from({ length: SURAH_COUNT }, (_, index) => index + 1).filter(
    (surah) => !starters.includes(surah),
  );
  const row = (surah: number, index: number) => {
    const info = quranStructure.surah(surah);
    return (
      <Pressable
        key={surah}
        accessibilityRole="button"
        accessibilityLabel={`${nameOf(surah)}, ${t('pick.verses', { count: info.verseCount })}`}
        onPress={() => onOpenSurah(surah)}
        testID={`memorize-surah-${surah}`}
        style={({ pressed }) => [
          styles.row,
          index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
          pressed && styles.pressed,
        ]}
      >
        <View style={styles.arabicName}>
          <OpticalArabic
            text={info.nameArabic}
            font="quranTitle"
            size={22}
            color={colors.ornament}
          />
        </View>
        <View style={styles.rowText}>
          {isArabic ? null : (
            <AppText variant="headline" color="ink">
              {info.nameTransliterated}
            </AppText>
          )}
          <AppText variant="footnote" color="inkSecondary">
            {t('pick.verses', { count: info.verseCount })}
          </AppText>
        </View>
        <Icon symbol={CHEVRON} textStyle="footnote" color="inkSecondary" />
      </Pressable>
    );
  };
  const resumeStep =
    resume === null ? null : (openSteps(stepScoresOf(progress, resume)).at(-1) ?? 'read');
  return (
    <Screen background="paper" scroll testID="memorize-pick">
      {/* The large title names the screen; the bar keeps the way back alone (D120). */}
      <TopBar kind="back" label={t('back')} onLeave={onLeave} />
      <View style={styles.content}>
        <AppText variant="largeTitle" color="ink">
          {t('pick.title')}
        </AppText>
        <AppText variant="body" color="inkSecondary">
          {t('pick.lead')}
        </AppText>
        {resume === null || resumeStep === null ? null : (
          <Card contentGap="sm" testID="memorize-resume">
            <AppText variant="title2" color="ink">
              {nameOf(resume)}
            </AppText>
            <AppText variant="subhead" color="inkSecondary">
              {t('pick.step', {
                n: openSteps(stepScoresOf(progress, resume)).length,
                step: t(STEP_COPY[resumeStep].name),
              })}
            </AppText>
            <ActionButton label={t('pick.continue')} onPress={() => onOpenSurah(resume)} />
          </Card>
        )}
        <AppText variant="headline" color="inkSecondary" accessibilityRole="header">
          {t('pick.startHere')}
        </AppText>
        <Card padding="sm">
          <View>{starters.map(row)}</View>
        </Card>
        <Card padding="sm">
          <View>{others.map(row)}</View>
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
    paddingHorizontal: layout.screenMargin,
    paddingBottom: spacing.xl,
  },
  row: {
    minHeight: layout.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  arabicName: { width: 90, alignItems: 'center' },
  rowText: { flex: 1 },
  pressed: { opacity: stateOpacity.pressed },
});
