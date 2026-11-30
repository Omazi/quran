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
  layout,
  pieceSizes,
  spacing,
  ProgressThread,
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
  /**
   * "Reconnaître": given the button, which the rosette grows out of. Absent since the rosette
   * moved to the tab bar (D89): the button is then not shown. Kept as the fallback the owner
   * named, should the tab bar's rosette have to go.
   */
  onRecognize?: (button: ActionButtonView | null) => void;
}

/** What "Lire et arroser" says: the day's goal reached, a thirsty garden, or the usual words. */
export function readLabelKey(
  layout: HomeReadyModel['layout'],
  pagesRead: number,
  goalPages: number,
): 'actions.read' | 'actions.readOnePage' | 'actions.continue' {
  // In a drought the exact effort, which also fits on one line (rendu 4.7, owner's answer 3).
  if (layout === 'thirsty') return 'actions.readOnePage';
  return goalPages > 0 && pagesRead >= goalPages ? 'actions.continue' : 'actions.read';
}

/**
 * The foot of the home garden (rapport ui-complet 4.1 to 4.9, approved by the owner on
 * 29 November 2026): what grows is the callout pinned to the plant (`GrowthCallout`); here, the
 * day's reading on the sky, named, then the two actions.
 *
 * - **« Aujourd’hui »** on the left, « 3 pages sur 5 » on the right, the water gauge under them
 *   (`ProgressThread`, « le fil d'eau », a notch per page of the goal, gold once it is reached, D88). It is a readout of the content, not a
 *   control: no glass under it (liquid-glass.md › Where the material belongs: never in the content
 *   layer); the veil at the foot of the screen keeps it readable on every sky (`LivingHome`).
 *   VoiceOver reads it once, as a progress bar named « Aujourd’hui » (progress-indicators.md ›
 *   Best practices).
 * - **« Lire et arroser »**, the one filled action with its drop (buttons.md › Style: one prominent
 *   action). « Lire une page » in a drought, « Continuer la lecture » once the goal is met.
 * - **« Reconnaître »** (only while `onRecognize` is given: since D89 the rosette is in the tab
 *   bar), a glass capsule with its rosette and its name, beside it (owner's answer 2;
 *   buttons.md › Style: style, not size, tells the preferred one; buttons.md › Content: a short
 *   label says more than the mark alone). Both are 54 points high.
 * - The two buttons stack, each full width, at large text sizes rather than cut a word
 *   (typography.md › Supporting Dynamic Type; rendu 4.1-lg). A garden watered again after a
 *   drought says so once, on a glass row above (feedback.md › Best practices; rendu 4.9).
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
        <View style={styles.today} testID="home-today">
          {/* Read once, by the bar below (its label and its value). */}
          <View
            style={styles.todayRow}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            testID="home-today-text"
          >
            <AppText variant="subhead" emphasized color="heading" style={styles.todayLabel}>
              {t('today.label')}
            </AppText>
            <AppText variant="subhead" color="heading">
              {pagesToday}
            </AppText>
          </View>
          <ProgressThread
            value={{ kind: 'counted', reached: today.pagesRead, total: today.goalPages }}
            accessibilityLabel={t('today.label')}
            accessibilityValue={pagesToday}
            testID="home-today-bar"
          />
        </View>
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
        {onRecognize === undefined ? null : (
          <ActionButton
            variant="glassInk"
            isSnug={isSideBySide}
            label={t('actions.recognize')}
            accessibilityLabel={t('actions.recognizeLabel')}
            leading={<RosetteMark size={pieceSizes.markInButton} tone="ink" />}
            onPress={() => onRecognize(recognizeButton.current)}
            fullWidth={!isSideBySide}
            measureRef={recognizeButton}
            testID="home-recognize"
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The screen's one margin (D74): the gauge and the buttons line up with the title.
  inside: { paddingHorizontal: layout.screenMargin, paddingBottom: layout.controlGap },
  notice: { marginBottom: layout.controlGap },
  noticeInside: { paddingHorizontal: layout.dock.sides, paddingVertical: layout.dock.top },
  today: { rowGap: spacing.sm, marginBottom: layout.controlGap + spacing.xs },
  todayRow: { flexDirection: 'row', alignItems: 'baseline', columnGap: spacing.md },
  todayLabel: { flexGrow: 1, flexShrink: 1 },
  actions: { gap: layout.controlGap },
  actionRow: { flexDirection: 'row', alignItems: 'center' },
  actionColumn: { flexDirection: 'column', alignItems: 'stretch', gap: spacing.sm },
});
