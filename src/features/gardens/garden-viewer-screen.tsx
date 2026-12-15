import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { GardenView3D } from '@/features/garden';
import {
  AppText,
  Card,
  ContentUnavailable,
  GradientBackdrop,
  layout,
  spacing,
  useSafeInsets,
  type IconSymbol,
} from '@/ui';

import { formatBadgeDate } from './format';
import type { GardenView } from './gardens-model';
import { GardenWaiting } from './garden-waiting';
import { useGardenArt } from './use-garden-art';

export interface GardenViewerScreenProps {
  /** The garden to show; null when there is none (a badge that is gone, a garden now hidden). */
  view: GardenView | null;
  /**
   * The page is in front. Under another tab or the reader, the 3D garden lets its GL context go
   * (D52) and takes a new one when the page is back.
   */
  isFocused?: boolean;
  /** A friend's name: the card then says whose khatma or garden it is. Omitted on one's own. */
  ownerName?: string;
  testID?: string;
}

const UNAVAILABLE_SYMBOL: IconSymbol = { ios: 'leaf', android: 'eco' };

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
  ownerName,
  testID = 'garden-viewer',
}: GardenViewerScreenProps) {
  const { t, i18n } = useTranslation('gardens');
  const insets = useSafeInsets();
  // D162: the garden of the badge's level, its 3D model alone if its pictures are not here.
  const garden = useGardenArt(view?.styleId ?? null, { need: 'model' });
  const bottom = { marginBottom: insets.bottom + layout.controlGap };

  if (view === null) {
    return (
      <View style={styles.screen} testID={`${testID}-unavailable`}>
        <GradientBackdrop name="growing" style={StyleSheet.absoluteFill} />
        {/* writing.md › Provide clear next steps on any blank screens: what happened, what stays. */}
        <ContentUnavailable
          title={t('viewer.unavailableTitle')}
          description={t('viewer.unavailableText')}
          symbol={UNAVAILABLE_SYMBOL}
          testID={`${testID}-unavailable-state`}
        />
      </View>
    );
  }

  const name = t(`styles.${view.styleId}`);
  const overline = view.kind === 'khatma' ? t('viewer.finished') : t('current.title');
  const date = view.kind === 'khatma' ? formatBadgeDate(view.completedOn, i18n.language) : '';
  const progress =
    view.kind === 'current' && view.hizbCompleted !== null
      ? t('current.progress', { count: view.hizbCompleted })
      : t('badges.inProgress');
  const caption =
    view.kind === 'khatma'
      ? ownerName === undefined
        ? t('card.completed', { khatm: view.khatm, date })
        : t('viewer.friendKhatma', { khatm: view.khatm, name: ownerName, date })
      : !view.hasStarted
        ? t('current.notStarted')
        : ownerName === undefined || view.hizbCompleted === null
          ? progress
          : t('viewer.friendCurrent', { name: ownerName, progress });

  return (
    <View style={styles.screen} testID={testID}>
      <GradientBackdrop name="growing" style={StyleSheet.absoluteFill} />
      {/* The garden takes all the room above the card; its view dissolves at its edges. */}
      <View style={styles.garden}>
        {garden.art === null ? (
          <GardenWaiting
            state={garden.status}
            ownerName={ownerName}
            onRetry={garden.status === 'unavailable' ? garden.retry : undefined}
            testID={`${testID}-waiting`}
          />
        ) : (
          <GardenView3D
            state={view.state}
            hintPlacement="below"
            fill
            isActive={isFocused}
            art={garden.art}
            still={
              garden.hasPictures ? undefined : (
                <GardenWaiting state="loading" ownerName={ownerName} testID={`${testID}-still`} />
              )
            }
            testID={`${testID}-3d`}
          />
        )}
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
  sheet: { marginHorizontal: layout.screenMargin, gap: spacing.xs },
});
