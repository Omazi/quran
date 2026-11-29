import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { GARDEN_PICTURE_ASPECT_RATIO, GardenView3D } from '@/features/garden';
import { AppText, Card, GradientBackdrop, layout, Placeholder, spacing, useSafeInsets } from '@/ui';

import { formatBadgeDate } from './format';
import type { GardenView } from './gardens-model';
import { useGardenArt } from './use-garden-art';

export interface GardenViewerScreenProps {
  /** The garden to show; null when there is none (a badge that is gone, a garden now hidden). */
  view: GardenView | null;
  /**
   * The page is in front. Under another tab or the reader, the 3D garden lets its GL context go
   * (D52) and takes a new one when the page is back.
   */
  isFocused?: boolean;
  testID?: string;
}

/**
 * The garden of a badge, to look at (owner, 28 November 2026: a tap on a badge opens its garden,
 * which one turns and zooms). No mockup of its own: it is the visit's page (visite.png), the 3D
 * garden edge to edge under the system bar and the card resting at the bottom, without the visit's
 * actions. The garden is the screen's one signature (SwiftUI Design, step 4); the card says which
 * garden it is and when. A completed khatma's garden is whole, as it was finished; the garden in
 * progress is as it is now, never filled (owner: « toujours afficher le jardin actuel »).
 */
export function GardenViewerScreen({
  view,
  isFocused = true,
  testID = 'garden-viewer',
}: GardenViewerScreenProps) {
  const { t, i18n } = useTranslation('gardens');
  const insets = useSafeInsets();
  const { art, tint } = useGardenArt(view?.styleId ?? null);
  const bottom = { marginBottom: insets.bottom + layout.controlGap };

  if (view === null) {
    return (
      <View style={styles.screen} testID={`${testID}-unavailable`}>
        <GradientBackdrop name="growing" style={StyleSheet.absoluteFill} />
        <View style={styles.garden}>
          <Placeholder name={t('viewer.unavailable')} style={styles.placeholder} />
        </View>
      </View>
    );
  }

  const name = t(`styles.${view.styleId}`);
  const overline = view.kind === 'khatma' ? t('viewer.finished') : t('current.title');
  const caption =
    view.kind === 'khatma'
      ? t('card.completed', {
          khatm: view.khatm,
          date: formatBadgeDate(view.completedOn, i18n.language),
        })
      : !view.hasStarted
        ? t('current.notStarted')
        : view.hizbCompleted === null
          ? t('badges.inProgress')
          : t('current.progress', { count: view.hizbCompleted });

  return (
    <View style={styles.screen} testID={testID}>
      <GradientBackdrop name="growing" style={StyleSheet.absoluteFill} />
      {/* The garden takes all the room above the card; its view dissolves at its edges. */}
      <View style={styles.garden}>
        <GardenView3D
          state={view.state}
          hintPlacement="below"
          fill
          isActive={isFocused}
          art={art}
          tint={tint}
          testID={`${testID}-3d`}
        />
      </View>
      <Card style={[styles.sheet, bottom]} testID={`${testID}-card`}>
        {/* One element for VoiceOver: which garden, and when (accessibility.md › Vision). */}
        <View accessible accessibilityLabel={`${overline}, ${name}, ${caption}`}>
          <AppText variant="footnote" color="muted">
            {overline}
          </AppText>
          <AppText variant="title3" color="heading" accessibilityRole="header">
            {name}
          </AppText>
          <AppText variant="subhead" color="muted" testID={`${testID}-caption`}>
            {caption}
          </AppText>
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  garden: { flex: 1, justifyContent: 'center' },
  placeholder: {
    aspectRatio: GARDEN_PICTURE_ASPECT_RATIO,
    marginHorizontal: layout.screenMargin,
  },
  sheet: { marginHorizontal: layout.screenMargin, gap: spacing.xs },
});
