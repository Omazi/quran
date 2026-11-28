import { StyleSheet, View } from 'react-native';

import { quranStructure } from '@/data/quran';
import { MEMORIZE_STEPS, openSteps, stepScoresOf } from '@/domain/memorize';
import { useGenderedTranslation } from '@/features/gender';
import { ActionButton, AppText, Card, spacing } from '@/ui';

import { useMemorizeProgress } from './progress-store';

/** The surah practised furthest along the path, or null before any practice. */
export function surahInProgress(
  surahs: Readonly<Record<number, Partial<Record<string, number>>>>,
): number | null {
  let best: { surah: number; reached: number } | null = null;
  for (const key of Object.keys(surahs)) {
    const surah = Number(key);
    const reached = Object.keys(surahs[surah] ?? {}).length;
    if (best === null || reached > best.reached) best = { surah, reached };
  }
  return best?.surah ?? null;
}

/**
 * "Mémoriser" in the Coran tab (owner, 27 November 2026): what it is in one sentence, and the way
 * in, which resumes the surah in progress when there is one.
 */
export function MemorizeSection({
  onOpen,
  onResume,
}: {
  onOpen: () => void;
  onResume: (surah: number) => void;
}) {
  const { t } = useGenderedTranslation('memorize');
  const { progress } = useMemorizeProgress();
  const resume = surahInProgress(progress.surahs);
  const step =
    resume === null
      ? null
      : (openSteps(stepScoresOf(progress, resume)).at(-1) ?? MEMORIZE_STEPS[0]);
  return (
    <Card contentGap="sm" testID="memorize-section">
      <AppText variant="title2" color="ink" accessibilityRole="header">
        {t('section.title')}
      </AppText>
      <AppText variant="subhead" color="inkSecondary">
        {t('section.text')}
      </AppText>
      <View style={styles.actions}>
        {resume === null || step === null ? null : (
          <ActionButton
            label={t('section.resume', {
              name: quranStructure.surah(resume).nameTransliterated,
            })}
            onPress={() => onResume(resume)}
            testID="memorize-section-resume"
          />
        )}
        <ActionButton
          variant={resume === null ? 'filled' : 'tonal'}
          label={t('section.action')}
          onPress={onOpen}
          testID="memorize-section-open"
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({ actions: { gap: spacing.sm, marginTop: spacing.xs } });
