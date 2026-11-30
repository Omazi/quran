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
  /**
   * The pages of the day shown: the model's, or the count before the page just read until its
   * drop lands (« la ligne avance », D90).
   */
  pagesShown: number;
  /** "Lire et arroser": given the button, which the page rises from. */
  onRead: (button: ActionButtonView | null) => void;
  /**
   * "Reconnaître": given the button, which the rosette grows out of. Absent since the rosette
   * moved to the tab bar (D89): the button is then not shown. Kept as the fallback the owner
   * named, should the tab bar's rosette have to go.
   */
  onRecognize?: (button: ActionButtonView | null) => void;
}

/** What the main button says: the day's goal reached, a thirsty garden, or the usual words. */
export function readLabelKey(
  layout: HomeReadyModel['layout'],
  pagesRead: number,
  goalPages: number,
): 'actions.read' | 'actions.readOnePage' | 'actions.continue' {
  // In a drought the exact effort, which also fits on one line (rendu 4.7, owner's answer 3).
  if (layout === 'thirsty') return 'actions.readOnePage';
  return isGoalReached(pagesRead, goalPages) ? 'actions.continue' : 'actions.read';
}

export function isGoalReached(pagesRead: number, goalPages: number): boolean {
  return goalPages > 0 && pagesRead >= goalPages;
}

/**
 * The foot of the home garden, « le quai » (award redesign, planche-02, D90): one line of water,
 * then the day's reading and one button.
 *
 * - **« Le fil d'eau »** across the width (`ProgressThread`, a notch per page of the goal), lit
 *   towards its end, **gold once the goal is reached** (gold is the reward, never a button). It
 *   moves on when a page is counted (`animatesChange`). A readout, not a control: no glass under it
 *   (liquid-glass.md › Where the material belongs); the foot veil keeps it readable on every sky.
 *   VoiceOver reads it once, a progress bar named « Aujourd’hui » with « 3 pages sur 5 »
 *   (progress-indicators.md › Best practices: a determinate indicator, a description).
 * - **« Aujourd’hui »**, then « 3 pages sur 5 » in the title face (the mockup's `.quai .val`);
 *   « Objectif atteint » once the goal is reached.
 * - **One button**: « Lire et arroser », filled, with its drop (buttons.md › Style: one prominent
 *   action per view); « Lire une page » in a drought; once the goal is reached the green steps
 *   back, « Continuer la lecture » on glass with a book (planche-02: « rien n’est plus demandé
 *   aujourd’hui »; liquid-glass.md › Color on glass: no colour where nothing is asked).
 * - **« Reconnaître »** is the tab bar's rosette (D89): no button here. The named glass capsule
 *   is kept as the owner's fallback, alone on a row under the dock, only if `onRecognize` is given.
 * - At large text sizes the day's reading goes above the button, both full width
 *   (typography.md › Supporting Dynamic Type: a stacked layout at large sizes).
 */
export function GardenPanel({
  model,
  appearance,
  veil,
  pagesShown,
  onRead,
  onRecognize,
}: GardenPanelProps) {
  const { t, i18n } = useGenderedTranslation('home');
  const { fontScale } = useWindowDimensions();
  const readButton = useRef<ActionButtonView>(null);
  const recognizeButton = useRef<ActionButtonView>(null);
  const isSideBySide = fontScale <= layout.sideBySideMaxFontScale;
  const { today, layout: homeLayout } = model;
  const pagesToday = t('today.pages', { count: pagesShown, goal: today.goalPages });
  // VoiceOver hears the day as it is, at once; only the picture waits for the drop (D90).
  const pagesHeard = t('today.pages', { count: today.pagesRead, goal: today.goalPages });
  const isDone = isGoalReached(pagesShown, today.goalPages);
  // Where the button opens, said to VoiceOver (voiceover.md › Hints).
  const place = resumePlaceOf(model.reading.nextPage, i18n.language);
  const where = t(model.reading.hasStarted ? 'today.resume' : 'today.start', {
    page: model.reading.nextPage,
  });
  const hasGoal = today.goalPages > 0;
  return (
    <View style={styles.inside} testID="home-panel">
      {model.notice === 'recovering' ? (
        <GlassSurface appearance={appearance} shape="dock" veil={veil} style={styles.notice}>
          <View style={styles.noticeInside}>
            <RecoveringBanner />
          </View>
        </GlassSurface>
      ) : null}
      {hasGoal ? (
        <ProgressThread
          value={{ kind: 'counted', reached: today.pagesRead, total: today.goalPages }}
          drawnValue={{ kind: 'counted', reached: pagesShown, total: today.goalPages }}
          animatesChange
          accessibilityLabel={t('today.label')}
          accessibilityValue={pagesHeard}
          style={styles.thread}
          testID="home-today-bar"
        />
      ) : null}
      <View style={isSideBySide ? styles.row : styles.column} testID="home-today">
        {hasGoal ? (
          // Read once, by the line above (its label and its value).
          <View
            style={isSideBySide ? styles.todaySide : styles.todayStacked}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            testID="home-today-text"
          >
            <AppText variant="footnote" color="heading">
              {t(isDone ? 'today.goalReached' : 'today.label')}
            </AppText>
            <AppText
              key={pagesToday}
              variant="title2"
              color="heading"
              accessibilityRole="text"
              testID="home-today-value"
            >
              {pagesToday}
            </AppText>
          </View>
        ) : null}
        <ActionButton
          variant={isDone ? 'glassInk' : 'filled'}
          label={t(readLabelKey(homeLayout, pagesShown, today.goalPages))}
          symbol={isDone ? HOME_SYMBOLS.book : HOME_SYMBOLS.drop}
          accessibilityHint={`${place.name}, ${where}`}
          onPress={() => onRead(readButton.current)}
          fullWidth={!isSideBySide || !hasGoal}
          measureRef={readButton}
          testID="home-read"
        />
      </View>
      {onRecognize !== undefined ? (
        <View style={styles.recognize}>
          <ActionButton
            variant="glassInk"
            label={t('actions.recognize')}
            accessibilityLabel={t('actions.recognizeLabel')}
            leading={<RosetteMark size={pieceSizes.markInButton} tone="ink" />}
            onPress={() => onRecognize(recognizeButton.current)}
            measureRef={recognizeButton}
            testID="home-recognize"
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // The screen's one margin (D74): the line and the button line up with the title.
  inside: { paddingHorizontal: layout.screenMargin, paddingBottom: layout.controlGap },
  notice: { marginBottom: layout.controlGap },
  noticeInside: { paddingHorizontal: layout.dock.sides, paddingVertical: layout.dock.top },
  // The mockup's `.quai .fil { margin-bottom: 14px }`.
  thread: { marginBottom: layout.controlGap + spacing.xs / 2 },
  row: { flexDirection: 'row', alignItems: 'center', columnGap: layout.controlGap },
  column: { flexDirection: 'column', alignItems: 'stretch', rowGap: spacing.sm },
  todaySide: { flexGrow: 1, flexShrink: 1 },
  todayStacked: { alignSelf: 'stretch' },
  recognize: { marginTop: layout.controlGap },
});
