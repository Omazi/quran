import { Image, type ImageContentPosition } from 'expo-image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import type { GardenState } from '@/domain/garden';
import { motion, Placeholder, useReducedMotion } from '@/ui';

import { FadingLayer } from './fading-layer';
import {
  GARDEN_PICTURE_ASPECT_RATIO,
  GARDEN_PICTURE_POSITION,
  GARDEN_SCENE_BAND_MIN_HEIGHT,
} from './config';
import { LEVEL_1_ART, type GardenArt, type GardenImageSource } from './garden-art';
import {
  firstWaterPage,
  gardenPicture,
  pictureNames,
  type GardenImageNames,
} from './garden-picture';
import { gardenSceneLabel, gardenSceneName } from './garden-words';
import { GrowingSprite } from './growing-sprite';
import { growingTarget } from './growth-motion';
import { useGardenPictureSequence } from './use-garden-picture';

/**
 * A page of the first water fades into the next (animate skill: a state that changes, under
 * 300 ms); at once with Reduce Motion, as every picture of the scene.
 */
const FIRST_WATER_FADE_MS = motion.durationsMs.standard;

/**
 * How much room the scene takes. `band`: the width it is given and the height its picture
 * needs, as on the home screen. `fill`: all the space of its parent, as on a page of the
 * first-launch flow; the picture is shown whole inside it, resting on its bottom edge, so that
 * what follows the scene sits right under the garden and the free space, if any, is above it.
 */
export type GardenSceneSize = 'band' | 'fill';

/**
 * PROVISIONAL (D46): a colour cast laid over the level-1 pictures, for a garden style that has no
 * pictures of its own yet. Only the garden is cast, not its water nor the empty space around it.
 */
export interface GardenSceneTint {
  /** A plain colour value (not a dynamic one: the image tints with a single colour). */
  readonly color: string;
  /** How strong the cast is, from 0 to 1. */
  readonly opacity: number;
}

export interface GardenSceneProps {
  /** The garden to show, exactly as the garden module describes it. */
  state: GardenState;
  size: GardenSceneSize;
  /** Where the picture rests in a taller box (`fill`): its bottom edge (default) or the middle. */
  anchor?: 'bottom' | 'center';
  /**
   * The garden's art: the level-1 pictures by default, or a level garden downloaded with its
   * pictures (D46, docs/specs/garden-levels.md).
   */
  art?: GardenArt;
  /** Which pictures exist. Only tests give it: the app uses the set of `art`. */
  images?: GardenImageNames;
  /** A provisional colour cast for a garden style without pictures of its own (D46). */
  tint?: GardenSceneTint | null;
  /**
   * What VoiceOver says of the scene, in place of the words of the garden's state: the home's
   * own words (« Jeune jardin… », D112, D115), the same as the 3D view's above it.
   */
  label?: string;
  /**
   * A still image per state (the profile's portrait, D133): each new state fades in over this
   * long, with no walk through the states between and no growth in motion. Absent: the walk of
   * D26 and the plant that grows.
   */
  fadeMs?: number;
}

/** One layer of the picture: a rendered image, as tall and wide as the scene, never cropped. */
function Layer({
  asset,
  transitionMs,
  position,
  tint,
}: {
  asset: GardenImageSource | undefined;
  transitionMs: number;
  position: ImageContentPosition;
  tint?: GardenSceneTint;
}) {
  if (asset === undefined) return null;
  return (
    <Image
      source={asset}
      style={
        tint === undefined
          ? StyleSheet.absoluteFill
          : [StyleSheet.absoluteFill, { opacity: tint.opacity }]
      }
      // A tinted copy of the picture keeps only its shape and casts one colour over it.
      tintColor={tint?.color}
      contentFit="contain"
      contentPosition={position}
      // The garden is described once, by the scene: the layers are not elements of their own.
      accessible={false}
      // A fade between two pictures; none when the picture comes at once.
      transition={transitionMs > 0 ? { duration: transitionMs, effect: 'cross-dissolve' } : null}
      // Local files: nothing to wait for, nothing to keep once the scene is gone.
      cachePolicy="memory"
    />
  );
}

/**
 * The garden on screen, and its only entry point (decision D12). It receives a `GardenState` and
 * a size, nothing else: the day a 3D engine exists, only this component changes.
 *
 * It shows the picture of its garden (`art`, level 1 by default) that matches the state
 * (`gardenPicture`): the dry
 * garden and the water laid over it. The element of the hizb in progress is drawn over it from
 * its first counted page, smaller while it grows, one step per stage (owner, 25 November 2026,
 * replacing D35's "only when its hizb is complete"; `GrowingSprite`). Only those images are loaded. When the state jumps
 * several steps the pictures in between are shown in order (D26); with "reduce motion" the final
 * one comes at once. When the set lacks a picture the state needs, a neutral named placeholder
 * stands in, never a broken image. The accessibility label says the state in words either way
 * (voiceover.md › Descriptions).
 */
export function GardenScene({
  state,
  size,
  anchor = 'bottom',
  art = LEVEL_1_ART,
  images = art.images,
  tint = null,
  label: givenLabel,
  fadeMs,
}: GardenSceneProps) {
  const { t } = useTranslation('garden');
  const target = gardenPicture(state, { images });
  const { picture, transitionMs } = useGardenPictureSequence(target, images, { fadeMs });
  const label = givenLabel ?? gardenSceneLabel(state, t);
  const position = anchor === 'center' ? 'center' : GARDEN_PICTURE_POSITION;
  const [box, setBox] = useState({ width: 0, height: 0 });
  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setBox({ width, height });
  };
  const growing = growingTarget(state);
  const isMotionReduced = useReducedMotion();
  const firstWaterPages = firstWaterPage(state);
  const firstWater = firstWaterPages === null ? undefined : art.firstWater?.(firstWaterPages);

  if (picture === null) {
    return (
      <Placeholder
        name={gardenSceneName(state, t)}
        accessibilityLabel={label}
        style={[styles[size], styles.placeholder]}
        testID="garden-scene"
      />
    );
  }

  const names = pictureNames(picture);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={styles[size]}
      onLayout={onLayout}
      testID="garden-scene"
    >
      <Layer asset={art.base(names.base)} transitionMs={transitionMs} position={position} />
      {tint === null ? null : (
        <Layer
          asset={art.base(names.base)}
          transitionMs={transitionMs}
          position={position}
          tint={tint}
        />
      )}
      <FadingLayer
        asset={names.water === null ? undefined : art.water(names.water)}
        transitionMs={transitionMs}
        position={position}
      />
      {
        // The first water of the garden (D111): what its pages draw over the bare earth, the basin
        // full then the arms, each page fading into the next. Not the element drawn small.
        firstWater === undefined || picture.stage.count !== 0 ? null : (
          <FadingLayer
            asset={firstWater}
            transitionMs={fadeMs ?? (isMotionReduced ? 0 : FIRST_WATER_FADE_MS)}
            position={position}
          />
        )
      }
      {
        // Drawn once the pictures show every element before it (not during a walk of steps).
        growing !== null && firstWater === undefined && picture.stage.count === growing.hizb - 1 ? (
          <GrowingSprite
            sprite={art.sprite(growing.hizb)}
            growth={growing.growth}
            box={box}
            anchor={anchor}
            animates={fadeMs === undefined}
          />
        ) : null
      }
    </View>
  );
}

const styles = StyleSheet.create({
  band: { alignSelf: 'stretch', aspectRatio: GARDEN_PICTURE_ASPECT_RATIO },
  fill: { flex: 1 },
  // A minimum, never a fixed height: the name can wrap at the largest text sizes.
  placeholder: { minHeight: GARDEN_SCENE_BAND_MIN_HEIGHT },
});
