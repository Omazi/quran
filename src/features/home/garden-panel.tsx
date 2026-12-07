import { useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';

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
  textStyles,
} from '@/ui';
import { arabicTitleStyles } from '@/ui/tokens';

import { HOME_SYMBOLS } from './config';
import type { HomeReadyModel } from './home-model';
import { heightNow } from './measure-now';
import { RecoveringBanner } from './notice-banner';
import { resumePlaceOf } from './resume-place';
import { widestDayCounts } from './widest-day-count';

/** A value taller than this many lines of its face has broken over two. */
const VALUE_BROKEN_AT = 1.5;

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
 * - **One button**: « Reprendre page 245 », filled, with its drop (buttons.md › Style: one
 *   prominent action per view), and « Commencer page 1 » until a first page is read. Reading has
 *   one name everywhere, the Coran tab's (owner's decision of 4 December 2026, audit A à Z
 *   question 5; brand-spec › Voix: a button keeps the same name all along; writing.md › Getting
 *   started: consistent language), in a drought too. Once the goal is
 *   reached the green steps back: the same words on glass with a book (planche-02: « rien n’est
 *   plus demandé aujourd’hui »; liquid-glass.md › Color on glass: no colour where nothing is asked).
 *   VoiceOver hears where it opens as its hint, « Ouvre Al-Baqarah » (voiceover.md › Descriptions).
 * - **« Reconnaître »** is the tab bar's rosette (D89): no button here. The named glass capsule
 *   is kept as the owner's fallback, alone on a row under the dock, only if `onRecognize` is given.
 * - At large text sizes, or wherever the widest count of the day (« 40 pages sur 5 », « صفحة
 *   واحدة من 5 ») would break over two lines beside the button (« Reprendre page 245 » is wider
 *   than « Lire et arroser » was), the day's reading goes above the button, both full width
 *   (typography.md › Consider adjusting your layout at large font sizes: a stacked layout), and
 *   stays there for the day (D128).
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
  const { today } = model;
  const pagesToday = t('today.pages', { count: pagesShown, goal: today.goalPages });
  // « Commencer page 1 » until a page was read, then « Reprendre page N » (owner, 4 December 2026).
  const resumeLabel = t(model.reading.hasStarted ? 'actions.resume' : 'actions.start', {
    page: model.reading.nextPage,
  });
  // The place of the day's count is chosen for the day, not for the count of the moment (D128):
  // beside the button only if the widest count the day can reasonably write holds there on one
  // line, in this language, at this text size, with the day's goal. Measured unseen with the
  // count shown. Before, « 1 page sur 5 » sat beside the button at 393 points and « 2 pages sur
  // 5 » jumped above it, during the drop. A count of three digits can still break: the day then
  // goes above, once, and stays there (the count is not part of the key).
  const widest = widestDayCounts(i18n.language)
    .map((count) => ({ count, text: t('today.pages', { count, goal: today.goalPages }) }))
    .filter(({ text }) => text !== pagesToday);
  const fits = `${i18n.language}|${today.goalPages}|${resumeLabel}|${fontScale}`;
  const [brokeFor, setBrokeFor] = useState<string | null>(null);
  const oneLine =
    (i18n.language === 'ar' ? arabicTitleStyles.title2 : textStyles.title2).lineHeight * fontScale;
  const onValueLayout = (event: LayoutChangeEvent) => {
    if (event.nativeEvent.layout.height > oneLine * VALUE_BROKEN_AT) setBrokeFor(fits);
  };
  const isSideBySide = fontScale <= layout.sideBySideMaxFontScale && brokeFor !== fits;
  // Measured before the frame is drawn, the broken line is never seen: `onLayout` came a frame
  // later, and the web export showed « 1 page sur 5 » on two lines for two frames at each
  // opening of the home (D124). `onLayout` stays where a view cannot be measured at once.
  const valueBox = useRef<ComponentRef<typeof View>>(null);
  const widestBoxes = useRef<(ComponentRef<typeof View> | null)[]>([]);
  const measured = [pagesToday, ...widest.map(({ text }) => text)].join('|');
  useLayoutEffect(() => {
    if (!isSideBySide) return;
    const heights = [valueBox.current, ...widestBoxes.current].map(heightNow);
    if (heights.some((height) => height !== null && height > oneLine * VALUE_BROKEN_AT))
      setBrokeFor(fits);
  }, [fits, isSideBySide, oneLine, measured]);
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
          <View style={isSideBySide ? styles.todaySide : styles.todayStacked}>
            {/* Read once, by the line above (its label and its value). */}
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              testID="home-today-text"
            >
              <AppText variant="footnote" color="heading">
                {t(isDone ? 'today.goalReached' : 'today.label')}
              </AppText>
              {/* Measured on this box, not on the text: an Arabic title's frame carries the room
                  of its ink above and below, taken back by a negative margin (D125), and is taller
                  than a line and a half on one line; the box holds the lines only (D128). */}
              <View
                ref={valueBox}
                onLayout={isSideBySide ? onValueLayout : undefined}
                testID="home-today-value-box"
              >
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
            </View>
            {isSideBySide
              ? widest.map(({ count, text }, index) => (
                  // Laid out in the count's own width, never seen, never heard.
                  <View
                    key={text}
                    ref={(box) => {
                      widestBoxes.current[index] = box;
                    }}
                    style={styles.widest}
                    pointerEvents="none"
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    onLayout={onValueLayout}
                    testID={`home-today-widest-${count}`}
                  >
                    <AppText variant="title2" color="heading">
                      {text}
                    </AppText>
                  </View>
                ))
              : null}
          </View>
        ) : null}
        <ActionButton
          variant={isDone ? 'glassInk' : 'filled'}
          label={resumeLabel}
          symbol={isDone ? HOME_SYMBOLS.book : HOME_SYMBOLS.drop}
          accessibilityHint={t('actions.resumeHint', { surah: place.name })}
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
  // The widest counts of the day, measured in the count's width without taking any room (D128).
  widest: { position: 'absolute', bottom: 0, start: 0, end: 0, opacity: 0 },
  recognize: { marginTop: layout.controlGap },
});
