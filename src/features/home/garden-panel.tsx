import { useRef } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useGenderedTranslation } from '@/features/gender';
// The mark alone, not the whole listening module (which reaches the reader, then the home screen).
import { RosetteMark } from '@/features/listening/rosette/rosette-mark';
import {
  ActionButton,
  AppText,
  type ActionButtonView,
  GlassSurface,
  Icon,
  ProgressRing,
  WaterButton,
  layout,
  pieceSizes,
  spacing,
  stateOpacity,
  type IconSymbol,
} from '@/ui';

import { HOME_SYMBOLS } from './config';
import type { HomeReadyModel } from './home-model';
import { RecoveringBanner } from './notice-banner';
import { resumePlaceOf } from './resume-place';

const DISCLOSURE: IconSymbol = { ios: 'chevron.forward', android: 'chevron_right' };

export interface GardenPanelProps {
  model: HomeReadyModel;
  appearance: 'light' | 'dark';
  /** Opacity of the glass's tint where the app draws it (`useSkyChrome`). */
  veil: number;
  /** "Lire et arroser": given the button, which the page rises from. */
  onRead: (button: ActionButtonView | null) => void;
  /** "Reconnaître": given the button, which the rosette grows out of. */
  onRecognize: (button: ActionButtonView | null) => void;
  /** "Un grenadier pousse": the camera goes to the plant, a second tap comes back. */
  onLookAtGrowth: () => void;
  /** A new number when the drop of a page has just landed on the tree: the water in the button moves. */
  sloshKey?: number;
}

/** The first letter in capitals: the garden module writes its phrases to sit inside a sentence. */
function sentenceCase(text: string, language: string): string {
  return text.charAt(0).toLocaleUpperCase(language) + text.slice(1);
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
 * The glass dock at the bottom of the home garden (award review v3, approved by the owner on 28
 * November 2026; maquette `css/v3.css`, `.hm-panel`): one row about what grows ("Un grenadier
 * pousse, 3 pages sur 10 du hizb 25", its ring), then one button that is also the day's gauge
 * ("Lire et arroser 5/8", `WaterButton`) and the round rosette of "Reconnaître". The row of the
 * day's watering is gone: two gauges for one question was one too many (apple-design › 16,
 * simplicity; the review's "Moonlitt": hide the complexity). The rosette is a plain fill, not
 * glass, because it sits on the glass (liquid-glass.md › Review checklist, 2: no glass on glass).
 * A thirsty garden keeps the same places and changes its words, never its tone: "Le grenadier
 * t'attend", "Lui donner de l'eau" (ux-writing › empathy; review 3.8). The two buttons stack at
 * large text sizes rather than cut a word (typography.md › Supporting Dynamic Type).
 */
export function GardenPanel({
  model,
  appearance,
  veil,
  onRead,
  onRecognize,
  onLookAtGrowth,
  sloshKey,
}: GardenPanelProps) {
  const { t, i18n } = useGenderedTranslation('home');
  const { t: tGarden } = useGenderedTranslation('garden');
  const { fontScale } = useWindowDimensions();
  const readButton = useRef<ActionButtonView>(null);
  const recognizeButton = useRef<ActionButtonView>(null);
  const isSideBySide = fontScale <= layout.sideBySideMaxFontScale;
  const { today, hizb, garden, layout: homeLayout } = model;
  const isThirsty = homeLayout === 'thirsty';
  const next = garden.nextElement;
  const pagesToday = t('today.pages', { count: today.pagesRead, goal: today.goalPages });
  // Where "Lire et arroser" opens, said to VoiceOver (voiceover.md › Hints).
  const place = resumePlaceOf(model.reading.nextPage, i18n.language);
  const where = t(model.reading.hasStarted ? 'today.resume' : 'today.start', {
    page: model.reading.nextPage,
  });
  const growingTitle =
    next === null
      ? ''
      : sentenceCase(
          tGarden(`${isThirsty ? 'waiting' : 'growing'}.${next.element.kind}`),
          i18n.language,
        );
  return (
    <GlassSurface appearance={appearance} shape="dock" veil={veil} testID="home-panel">
      <View style={styles.inside}>
        {model.notice === 'recovering' ? <RecoveringBanner /> : null}
        {next !== null && hizb.inProgress !== null ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${growingTitle}, ${growingDetail()}`}
            accessibilityHint={t('growing.lookHint')}
            onPress={onLookAtGrowth}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            testID={isThirsty ? `home-notice-${garden.phase}` : 'home-growing'}
          >
            <ProgressRing
              progress={next.growth}
              size="panel"
              tone="growth"
              accessibilityLabel={growingTitle}
              accessibilityValue={t('growing.value', { percent: Math.round(next.growth * 100) })}
            >
              <Icon symbol={HOME_SYMBOLS.leafOutline} textStyle="callout" color="actionTint" />
            </ProgressRing>
            <View style={styles.text}>
              <AppText variant="headline">{growingTitle}</AppText>
              <AppText variant="footnote" color="muted">
                {growingDetail()}
              </AppText>
            </View>
            <Icon symbol={DISCLOSURE} textStyle="footnote" color="muted" />
          </Pressable>
        ) : (
          <View
            style={styles.row}
            accessible
            accessibilityLabel={tGarden('readout.hizb.value', {
              hizb: hizb.completed,
              total: hizb.total,
            })}
            testID="home-hizb-count"
          >
            <Icon symbol={HOME_SYMBOLS.leaf} textStyle="title3" color="actionTint" />
            <AppText variant="headline" style={styles.text}>
              {tGarden('readout.hizb.value', { hizb: hizb.completed, total: hizb.total })}
            </AppText>
          </View>
        )}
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
    </GlassSurface>
  );

  function growingDetail(): string {
    const pages = model.growingPages;
    const inProgress = hizb.inProgress ?? hizb.completed + 1;
    if (pages === null) return t('growing.lineAlone', { hizb: inProgress, total: hizb.total });
    return t('growing.ofHizb', {
      pages: t('growing.pages', { count: pages.read, total: pages.total }),
      hizb: inProgress,
    });
  }
}

const styles = StyleSheet.create({
  inside: {
    paddingHorizontal: layout.dock.sides,
    paddingTop: layout.dock.top,
    paddingBottom: layout.dock.bottom,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: layout.controlGap,
    minHeight: layout.touchTarget,
    paddingVertical: layout.panelRowPadding,
    paddingHorizontal: layout.dock.rowSides,
  },
  pressed: { opacity: stateOpacity.pressed },
  text: { flex: 1, rowGap: spacing.xs },
  actions: { marginTop: layout.dock.actionsTop, gap: layout.controlGap },
  actionRow: { flexDirection: 'row', alignItems: 'center' },
  actionColumn: { flexDirection: 'column', alignItems: 'stretch' },
});
