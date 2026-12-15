import { StyleSheet, View } from 'react-native';

import type { GardenState } from '@/domain/garden';
import { GARDEN_PICTURE_ASPECT_RATIO, GardenView3D } from '@/features/garden';
import { GardenWaiting } from '@/features/gardens/garden-waiting';
import { spacing } from '@/ui';

import type { HomeGardenArt } from './living-home';

export interface GardenStageProps {
  garden: GardenState;
  /** The home screen is in front (not under the reader): the growth plays when it is. */
  isActive?: boolean;
  /** The art of the person's level garden (D46); none: the first garden. */
  gardenArt?: HomeGardenArt;
}

/**
 * The garden, edge to edge on its gradient (the signature of the screen; charter, section 1), in
 * 3D: it turns under the finger and zooms with a pinch (D40), the garden of the person's level
 * (D46). Nothing is laid over it: what grows is said on the line under it (`GardenProgress`; maquettes 2026-11-26, 1A, chosen by the owner).
 * The garden itself is never mirrored (right-to-left.md › Images).
 */
export function GardenStage({ garden, isActive = true, gardenArt }: GardenStageProps) {
  return (
    <View style={styles.stage} testID="home-garden-stage">
      {gardenArt?.art === null ? (
        // D162: the garden of the person's level is coming, or cannot come: never another one.
        <View style={styles.waiting}>
          <GardenWaiting
            state={gardenArt.status}
            onRetry={gardenArt.retry}
            testID="home-garden-waiting"
          />
        </View>
      ) : (
        <GardenView3D
          state={garden}
          playsGrowth
          isActive={isActive}
          art={gardenArt?.art}
          tint={gardenArt?.tint ?? null}
          still={
            gardenArt?.hasPictures === false ? (
              <GardenWaiting state="loading" testID="home-garden-still" />
            ) : undefined
          }
          testID="home-garden-3d"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { alignSelf: 'stretch', marginTop: spacing.md },
  // The room of the garden's picture: the waiting is where the garden will stand.
  waiting: { aspectRatio: GARDEN_PICTURE_ASPECT_RATIO, justifyContent: 'center' },
});
