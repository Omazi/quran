import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';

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
  /** « Reprendre page N »: given the button, which the page rises from. */
  onRead: (button: ActionButtonView | null) => void;
  /**
   * "Reconnaître": given the button, which the rosette grows out of. Absent since the rosette
   * moved to the tab bar (D89): the button is then not shown. Kept as the fallback the owner
   * named, should the tab bar's rosette have to go.
   */
  onRecognize?: (button: ActionButtonView | null) => void;
}

export function isGoalReached(pagesRead: number, goalPages: number): boolean {
  return goalPages > 0 && pagesRead >= goalPages;
}

/**
 * The foot of the home garden, « le quai » (award redesign, planche-02, D90; one single block
 * since « le jardin sur l'eau », maquette « accueil v2 », D142): one line of words, the water
 * thread under it, and one button.
 *
 * - **The line of the day**: « Aujourd’hui » at the start, « 3 pages sur 5 » in the title face at
 *   the end of the same line (the mockup's `.quai`); « Objectif atteint » in place of
 *   « Aujourd’hui » once the goal is reached. One layout, in every language and at every text
 *   size: the count never stands beside the button, so it can no longer break beside it (the
 *   switch of D124 and D128, and the counts measured unseen, are gone with the defect they
 *   guarded). At the largest sizes the line wraps, the count under its label, both at the start.
 * - **« Le fil d'eau »** across the width, right under the words (`ProgressThread`, a notch per
 *   page of the goal), lit towards its end, **gold once the goal is reached** (gold is the
 *   reward, never a button). It moves on when a page is counted (`animatesChange`). A readout,
 *   not a control: no glass under it (liquid-glass.md › Where the material belongs); the foot
 *   veil keeps it readable on every sky. VoiceOver reads the day once, here: a progress bar named
 *   « Aujourd’hui » with « 3 pages sur 5 » (progress-indicators.md › Best practices: a
 *   determinate indicator, a description).
 * - **One button**, full width: « Reprendre page 245 », filled, with its drop (buttons.md › Style:
 *   one prominent action per view), and « Commencer page 1 » until a first page is read. Reading
 *   has one name everywhere, the Coran tab's (owner's decision of 4 December 2026, audit A à Z
 *   question 5; brand-spec › Voix: a button keeps the same name all along; writing.md › Getting
 *   started: consistent language), in a drought too. Once the goal is reached the green steps
 *   back: the same words on glass with a book (planche-02: « rien n’est plus demandé
 *   aujourd’hui »; liquid-glass.md › Color on glass: no colour where nothing is asked).
 *   VoiceOver hears where it opens as its hint, « Ouvre Al-Baqarah » (voiceover.md ›
 *   Descriptions).
 * - **« Reconnaître »** is the tab bar's rosette (D89): no button here. The named glass capsule
 *   is kept as the owner's fallback, alone on a row under the dock, only if `onRecognize` is given.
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
  const readButton = useRef<ActionButtonView>(null);
  const recognizeButton = useRef<ActionButtonView>(null);
  const { today } = model;
  const pagesToday = t('today.pages', { count: pagesShown, goal: today.goalPages });
  // « Commencer page 1 » until a page was read, then « Reprendre page N » (owner, 4 December 2026).
  const resumeLabel = t(model.reading.hasStarted ? 'actions.resume' : 'actions.start', {
    page: model.reading.nextPage,
  });
  // VoiceOver hears the day as it is, at once; only the picture waits for the drop (D90).
  const pagesHeard = t('today.pages', { count: today.pagesRead, goal: today.goalPages });
  const isDone = isGoalReached(pagesShown, today.goalPages);
  // Where the button opens, said to VoiceOver (voiceover.md › Descriptions).
  const place = resumePlaceOf(model.reading.nextPage, i18n.language);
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
      {/* The line of the day: « Aujourd’hui » at the start, the count at the end. Read once, by
          the thread under it (its label and its value). */}
      {hasGoal ? (
        <View
          style={styles.dayLine}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          testID="home-today"
        >
          <View testID="home-today-text">
            <AppText variant="footnote" color="heading">
              {t(isDone ? 'today.goalReached' : 'today.label')}
            </AppText>
          </View>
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
      <ActionButton
        variant={isDone ? 'glassInk' : 'filled'}
        label={resumeLabel}
        symbol={isDone ? HOME_SYMBOLS.book : HOME_SYMBOLS.drop}
        accessibilityHint={t('actions.resumeHint', { surah: place.name })}
        onPress={() => onRead(readButton.current)}
        fullWidth
        measureRef={readButton}
        testID="home-read"
      />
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
  // « Aujourd’hui » at the start, the count at the end of the same line; at the largest text
  // sizes the line wraps and the count goes under its label, both at the start (typography.md ›
  // Consider adjusting your layout at large font sizes). `alignContent` keeps the words of one
  // line together when it does (D122).
  dayLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    alignContent: 'center',
    justifyContent: 'space-between',
    columnGap: layout.controlGap,
  },
  // The mockup's `.quai .fil { margin-bottom: 14px }`, under the words of the day.
  thread: { marginTop: spacing.xs, marginBottom: layout.controlGap + spacing.xs / 2 },
  recognize: { marginTop: layout.controlGap },
});
