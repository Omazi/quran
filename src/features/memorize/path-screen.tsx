import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { quranStructure } from '@/data/quran';
import { MEMORIZE_STEPS, openSteps, stepScoresOf, type MemorizeStep } from '@/domain/memorize';
import { useGenderedTranslation } from '@/features/gender';
import { ActionButton, AppText, Screen, layout, spacing, stateOpacity, useColors } from '@/ui';

import { Cartouche, StepStar, TopBar } from './parts';
import { useMemorizeProgress } from './progress-store';
import { STEP_COPY } from './steps';

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/**
 * The path of a surah (shot 02): five stations on a gold thread. A step is done once it reached
 * the pass score (80 %); the next one opens then. Done steps can be done again; locked ones say
 * when they open.
 */
export function PathScreen({
  surah,
  onOpenStep,
  onLeave,
}: {
  surah: number;
  onOpenStep: (step: MemorizeStep) => void;
  onLeave: () => void;
}) {
  const { t } = useGenderedTranslation('memorize');
  const { i18n } = useTranslation();
  const colors = useColors();
  const { progress } = useMemorizeProgress();
  const scores = stepScoresOf(progress, surah);
  const open = openSteps(scores);
  const current = open.at(-1);
  const info = quranStructure.surah(surah);
  const name = i18n.language === 'ar' ? info.nameArabic : info.nameTransliterated;
  const digit = (n: number) =>
    i18n.language === 'ar'
      ? String(n).replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)] ?? d)
      : String(n);
  return (
    <Screen background="paper" scroll testID="memorize-path">
      <TopBar title={name} kind="back" label={t('back')} onLeave={onLeave} />
      <View style={styles.content}>
        <Cartouche surah={surah} />
        <View style={styles.trail}>
          <View style={[styles.thread, { backgroundColor: colors.ornamentLine }]} />
          {MEMORIZE_STEPS.map((step, index) => {
            const isOpen = open.includes(step);
            const isDone = isOpen && step !== current;
            const state = isDone ? 'done' : isOpen ? 'now' : 'locked';
            return (
              <Pressable
                key={step}
                accessibilityRole="button"
                accessibilityState={{ disabled: !isOpen }}
                accessibilityHint={isOpen ? undefined : t('steps.locked')}
                disabled={!isOpen}
                onPress={() => onOpenStep(step)}
                testID={`memorize-step-${step}`}
                style={({ pressed }) => [styles.station, pressed && styles.pressed]}
              >
                <StepStar number={digit(index + 1)} state={state} />
                <View style={styles.stationText}>
                  <AppText variant="title3" color={isOpen ? 'ink' : 'inkSecondary'}>
                    {t(STEP_COPY[step].name)}
                  </AppText>
                  <AppText variant="subhead" color="inkSecondary">
                    {isOpen ? t(STEP_COPY[step].text) : t('steps.locked')}
                  </AppText>
                  {isDone ? (
                    <AppText variant="footnote" color="actionTint">
                      {t('steps.done')}
                    </AppText>
                  ) : null}
                  {state === 'now' ? (
                    <View style={styles.cta}>
                      <ActionButton
                        label={t('pick.continue')}
                        onPress={() => onOpenStep(step)}
                        testID="memorize-path-continue"
                      />
                    </View>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingHorizontal: layout.screenMargin, paddingBottom: spacing.xl },
  trail: { gap: spacing.md },
  thread: { position: 'absolute', start: 25, top: 26, bottom: 26, width: 2, opacity: 0.6 },
  station: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  stationText: { flex: 1, gap: 2, paddingTop: spacing.xs },
  cta: { marginTop: spacing.sm },
  pressed: { opacity: stateOpacity.pressed },
});
