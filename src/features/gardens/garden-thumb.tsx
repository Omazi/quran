import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { GardenState } from '@/domain/garden';
import type { GardenStyleId } from '@/domain/levels';
import { baseAsset, GARDEN_PICTURE_ASPECT_RATIO, GardenScene } from '@/features/garden';
import { AppearanceScope, ProgressIndicator, useColorValues } from '@/ui';

import { useGardenArt } from './use-garden-art';

/**
 * A garden of a style, as a picture inside something that already says what it is (a badge, a
 * card, a step of the path): hidden from VoiceOver, the container carries the words.
 *
 * D162: never another garden's picture in its place. Until the pictures of its level are on the
 * device, the plot's silhouette stands in, with the system's activity indicator while they come
 * (progress-indicators.md › Best practices: keep it moving while something happens).
 */
export function GardenThumb({
  styleId,
  state,
  style,
  appearance,
  downloads = true,
}: {
  styleId: GardenStyleId;
  state: GardenState;
  style?: StyleProp<ViewStyle>;
  /** Fixes the appearance whatever the device's: for a picture that is always light. */
  appearance?: 'light' | 'dark';
  /**
   * False: only pictures already on the device, nothing downloaded (a friend's card in the list,
   * D162: a pack of 25 to 37 MB per level is not fetched for a card).
   */
  downloads?: boolean;
}) {
  const { t } = useTranslation('gardens');
  const garden = useGardenArt(styleId, { need: downloads ? 'pictures' : 'pictures-on-device' });
  const isWaiting =
    garden.status === 'loading' || (garden.status === 'ready' && !garden.hasPictures);
  return (
    <View
      style={style}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {garden.status === 'ready' && garden.hasPictures ? (
        <GardenScene state={state} size="band" anchor="center" art={garden.art} />
      ) : (
        <AppearanceScope appearance={appearance ?? null}>
          <GardenSilhouette testID="garden-thumb-silhouette" />
          {isWaiting ? (
            <View style={styles.indicator} testID="garden-thumb-waiting">
              {/* Hidden with the thumbnail: the container says what it is. */}
              <ProgressIndicator accessibilityLabel={t(`styles.${styleId}`)} />
            </View>
          ) : null}
        </AppearanceScope>
      )}
    </View>
  );
}

/**
 * A garden to come: the shape of a bare plot in one quiet colour. It tells nothing of the garden
 * (the surprise of D46), only that a place is waiting.
 */
export function GardenSilhouette({
  style,
  testID,
}: {
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const colors = useColorValues();
  return (
    <View
      style={[styles.silhouette, style]}
      testID={testID}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Image
        source={baseAsset('h00-f0')}
        style={StyleSheet.absoluteFill}
        contentFit="contain"
        tintColor={colors.dotEmpty}
        accessible={false}
        cachePolicy="memory"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  silhouette: { width: '100%', aspectRatio: GARDEN_PICTURE_ASPECT_RATIO },
  indicator: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
