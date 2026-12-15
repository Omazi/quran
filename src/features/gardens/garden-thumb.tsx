import { Image } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { GardenState } from '@/domain/garden';
import type { GardenStyleId } from '@/domain/levels';
import { baseAsset, GARDEN_PICTURE_ASPECT_RATIO, GardenScene } from '@/features/garden';
import { AppearanceScope, useColorValues } from '@/ui';

import { useGardenArt } from './use-garden-art';

/**
 * A garden of a style, as a picture inside something that already says what it is (a badge, a
 * card, a step of the path): hidden from VoiceOver, the container carries the words.
 *
 * D163: the garden of its level, in its state, from the thumbnails shipped with the app (the
 * nearest sampled step): never another garden, never a download. `prefersPack`: a large picture
 * of the person's own garden (the sheet of a finished hizb) takes the full pictures of its pack
 * when they are on the device, the thumbnail until then.
 */
export function GardenThumb({
  styleId,
  state,
  style,
  appearance,
  prefersPack = false,
}: {
  styleId: GardenStyleId;
  state: GardenState;
  style?: StyleProp<ViewStyle>;
  /** Fixes the appearance whatever the device's: for a picture that is always light. */
  appearance?: 'light' | 'dark';
  /** The full pictures of the level's pack, when they are on the device (the person's own). */
  prefersPack?: boolean;
}) {
  const thumbnail = useGardenArt(styleId, { need: 'thumbnail' });
  const pack = useGardenArt(styleId, { need: prefersPack ? 'pictures-on-device' : 'thumbnail' });
  const art = prefersPack && pack.status === 'ready' ? pack.art : thumbnail.art;
  return (
    <View
      style={style}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="garden-thumb"
    >
      {art !== null ? (
        <GardenScene state={state} size="band" anchor="center" art={art} />
      ) : (
        // No thumbnail for this style: a new garden shipped without its set (a test forbids it).
        <AppearanceScope appearance={appearance ?? null}>
          <GardenSilhouette testID="garden-thumb-silhouette" />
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
});
