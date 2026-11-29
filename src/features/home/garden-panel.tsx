import { useRef } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { useGenderedTranslation } from '@/features/gender';
// The mark alone, not the whole listening module (which reaches the reader, then the home screen).
import { RosetteMark } from '@/features/listening/rosette/rosette-mark';
import {
  ActionButton,
  type ActionButtonView,
  AppText,
  GlassSurface,
  SegmentProgress,
  layout,
  pieceSizes,
  spacing,
} from '@/ui';

import { HOME_SYMBOLS } from './config';
import type { HomeReadyModel } from './home-model';
import { RecoveringBanner } from './notice-banner';
import { resumePlaceOf } from './resume-place';

export interface GardenPanelProps {
  model: HomeReadyModel;
  appearance: 'light' | 'dark';
  /** Opacity of the glass's tint where the app draws it (`useSkyChrome`). */
  veil: number;
  /** "Lire et arroser": given the button, which the page rises from. */
  onRead: (button: ActionButtonView | null) => void;
  /** "Reconnaître": given the button, which the rosette grows out of. */
  onRecognize: (button: ActionButtonView | null) => void;
}

/** What "Lire et arroser" says: the day's goal reached, a thirsty garden, or the usual words. */
export function readLabelKey(
  layout: HomeReadyModel['layout'],
  pagesRead: number,
  goalPages: number,
): 'actions.read' | 'actions.giveWater' | 'actions.continue' {
  if (layout === 'thirsty') return 'actions.giveWater';
  return goalPages > 0 && pagesRead >= goalPages ? 'actions.continue' : 'actions.read';
}

/**
 * The foot of the home garden, home design B (approved by the owner on 29 November 2026), made
 * plainer by his brief on the home's clarity (29 November 2026): what grows is the callout pinned
 * to the plant (`GrowthCallout`, « Hizb 1 : 2 pages sur 11 »); here, the day's reading on its own
 * glass row, named (« Aujourd’hui : 2 pages sur 7 » and one bar per page of the goal,
 * `SegmentProgress`, maquette-wow `.segs`), then the actions.
 *
 * - **« Lire et arroser »** is a plain filled button with its drop (`ActionButton`): the water that
 *   filled it and the line at its edge looked like a handle to drag; the day's count has its own
 *   place above (buttons.md › Best practices: a button says what it does; progress-indicators.md:
 *   a labelled indicator). It keeps its words: « Lui donner de l’eau » in a drought, « Continuer la
 *   lecture » once the goal is met (ux-writing › empathy).
 * - **« Reconnaître »** says its name under the round rosette, as a tab's label, secondary to the
 *   filled one (buttons.md › Style: one prominent action; the brief: a short label); in one
 *   column, at large text sizes, the name is inside its full-width capsule.
 * - The two buttons stack at large text sizes rather than cut a word (typography.md › Supporting
 *   Dynamic Type). A garden watered again after a drought says so once, on a glass row above
 *   (feedback.md › Best practices).
 */
export function GardenPanel({ model, appearance, veil, onRead, onRecognize }: GardenPanelProps) {
  const { t, i18n } = useGenderedTranslation('home');
  const { fontScale } = useWindowDimensions();
  const readButton = useRef<ActionButtonView>(null);
  const recognizeButton = useRef<ActionButtonView>(null);
  const isSideBySide = fontScale <= layout.sideBySideMaxFontScale;
  const { today, layout: homeLayout } = model;
  const pagesToday = t('today.pages', { count: today.pagesRead, goal: today.goalPages });
  // Where "Lire et arroser" opens, said to VoiceOver (voiceover.md › Hints).
  const place = resumePlaceOf(model.reading.nextPage, i18n.language);
  const where = t(model.reading.hasStarted ? 'today.resume' : 'today.start', {
    page: model.reading.nextPage,
  });
  return (
    <View style={styles.inside} testID="home-panel">
      {model.notice === 'recovering' ? (
        <GlassSurface appearance={appearance} shape="dock" veil={veil} style={styles.notice}>
          <View style={styles.noticeInside}>
            <RecoveringBanner />
          </View>
        </GlassSurface>
      ) : null}
      {today.goalPages > 0 ? (
        <GlassSurface appearance={appearance} shape="dock" veil={veil} style={styles.notice}>
          <View style={styles.todayInside} testID="home-today">
            {/* Read once, by the bar below (its label and its value). */}
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <AppText variant="footnoteEmphasized" color="heading" testID="home-today-text">
                {t('today.value', { pages: pagesToday })}
              </AppText>
            </View>
            <SegmentProgress
              total={today.goalPages}
              reached={today.pagesRead}
              accessibilityLabel={t('today.label')}
              accessibilityValue={pagesToday}
              testID="home-today-bar"
            />
          </View>
        </GlassSurface>
      ) : null}
      <View style={[styles.actions, isSideBySide ? styles.actionRow : styles.actionColumn]}>
        <ActionButton
          label={t(readLabelKey(homeLayout, today.pagesRead, today.goalPages))}
          symbol={HOME_SYMBOLS.drop}
          accessibilityHint={`${place.name}, ${where}`}
          onPress={() => onRead(readButton.current)}
          grows={isSideBySide}
          fullWidth={!isSideBySide}
          measureRef={readButton}
          testID="home-read"
        />
        {isSideBySide ? (
          // Its short name under the round rosette, as a tab's: the main button keeps its line.
          <View style={styles.recognize}>
            <ActionButton
              variant="glass"
              accessibilityLabel={t('actions.recognizeLabel')}
              leading={<RosetteMark size={pieceSizes.markInRound} tone="tonal" />}
              onPress={() => onRecognize(recognizeButton.current)}
              measureRef={recognizeButton}
              testID="home-recognize"
            />
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <AppText variant="caption" color="heading" testID="home-recognize-caption">
                {t('actions.recognize')}
              </AppText>
            </View>
          </View>
        ) : (
          <ActionButton
            variant="glass"
            label={t('actions.recognize')}
            accessibilityLabel={t('actions.recognizeLabel')}
            leading={<RosetteMark size={pieceSizes.markInRound} tone="tonal" />}
            onPress={() => onRecognize(recognizeButton.current)}
            fullWidth
            measureRef={recognizeButton}
            testID="home-recognize"
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The places of v3: the buttons stay where the dock held them (its sides and its foot).
  inside: {
    paddingHorizontal: layout.dock.sides,
    paddingBottom: layout.dock.bottom,
  },
  notice: { marginBottom: layout.controlGap },
  todayInside: {
    rowGap: spacing.sm,
    paddingHorizontal: layout.dock.sides + spacing.xs,
    paddingVertical: layout.controlGap,
  },
  noticeInside: { paddingHorizontal: layout.dock.sides, paddingVertical: layout.dock.top },
  actions: { gap: layout.controlGap },
  actionRow: { flexDirection: 'row', alignItems: 'flex-start' },
  recognize: { alignItems: 'center', rowGap: spacing.xs },
  actionColumn: { flexDirection: 'column', alignItems: 'stretch' },
});
