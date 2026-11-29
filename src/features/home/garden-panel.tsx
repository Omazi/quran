import { useRef } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { useGenderedTranslation } from '@/features/gender';
// The mark alone, not the whole listening module (which reaches the reader, then the home screen).
import { RosetteMark } from '@/features/listening/rosette/rosette-mark';
import {
  ActionButton,
  type ActionButtonView,
  GlassSurface,
  WaterButton,
  layout,
  pieceSizes,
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
  /** A new number when the drop of a page has just landed on the tree: the water in the button moves. */
  sloshKey?: number;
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
 * The foot of the home garden, home design B (approved by the owner on 29 November 2026): the two
 * actions float over the garden on their own, where the v3 dock had them, and the dock's glass and
 * its row about what grows are gone. What grows is now a callout pinned to the plant
 * (`GrowthCallout`), which costs no glass more than the dock did (liquid-glass.md › Review
 * checklist, 2). One button that is also the day's gauge ("Lire et arroser 3/5", `WaterButton`)
 * and the round rosette of "Reconnaître", a plain fill (its look of v3, unchanged). A thirsty
 * garden keeps the same places and changes its words, never its tone: "Lui donner de l'eau"
 * (ux-writing › empathy; review 3.8). The two buttons stack at large text sizes rather than cut a
 * word (typography.md › Supporting Dynamic Type). A garden watered again after a drought says so
 * once, on a glass row above the buttons, the dock's first row in v3 (feedback.md › Best practices).
 */
export function GardenPanel({
  model,
  appearance,
  veil,
  onRead,
  onRecognize,
  sloshKey,
}: GardenPanelProps) {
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
      <View style={[styles.actions, isSideBySide ? styles.actionRow : styles.actionColumn]}>
        <WaterButton
          label={t(readLabelKey(homeLayout, today.pagesRead, today.goalPages))}
          symbol={HOME_SYMBOLS.drop}
          read={today.pagesRead}
          goal={today.goalPages}
          accessibilityValue={t('today.value', { pages: pagesToday })}
          accessibilityHint={`${place.name}, ${where}`}
          onPress={() => onRead(readButton.current)}
          sloshKey={sloshKey}
          grows={isSideBySide}
          measureRef={readButton}
          testID="home-read"
        />
        <ActionButton
          variant="glass"
          accessibilityLabel={t('actions.recognizeLabel')}
          leading={<RosetteMark size={pieceSizes.markInRound} tone="tonal" />}
          onPress={() => onRecognize(recognizeButton.current)}
          fullWidth={!isSideBySide}
          measureRef={recognizeButton}
          testID="home-recognize"
        />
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
  noticeInside: { paddingHorizontal: layout.dock.sides, paddingVertical: layout.dock.top },
  actions: { gap: layout.controlGap },
  actionRow: { flexDirection: 'row', alignItems: 'center' },
  actionColumn: { flexDirection: 'column', alignItems: 'stretch' },
});
