import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { DeepWater } from '@/features/listening/views/deep-water';
import {
  GradientBackdrop,
  SkyGradient,
  StorySunLight,
  togetherSky,
  useAppearance,
  type StorySkyName,
} from '@/ui';

import { STORY_MOTION } from '../config';
import { clamp, nightLook, smooth } from '../story-math';
import { introSkyColors, PAGE_SKIES, RETURN_SKY, skyLayerOpacity } from '../story-skies';
import type { StageProps } from './stage-props';

/**
 * The sky behind the whole first launch, in one light (ui-award `intro-*`, D98: « une seule
 * lumière »). Under everything, one sky per page of the garden's story, like a day (story-skies.ts;
 * D61), each with its own sun where the mockup puts it (`StorySunLight`): they change on a clock
 * when a page is chosen (`sky`, the place among them), never with the finger. Over them, the two
 * pages of the voice are in the deep water of Reconnaître (D89: `DeepWater`, its one light high on
 * the screen), a curtain that comes down and goes up under the finger (motion spec §4). After it
 * the presentation comes back to the sky: the golden hour of the friends, then the morning of the
 * last pages, each with its sun. No other light: no glow behind the garden, no light of the dusk.
 * In dark mode the skies of the day are one night (D110), the dawns their own low light, and each
 * sun keeps a dim halo only.
 */
export function StageSky({
  position,
  layout,
  marks,
  reducedMotion,
  sky,
  skies,
}: StageProps & {
  /** The place among the skies of the pages (story-skies.ts), walked on a clock. */
  sky: SharedValue<number>;
  /**
   * The skies of the day as layers: `PAGE_SKIES`, and for the four pages of the first launch the
   * morning of the goal over them (`SHORT_FLOW_SKIES`, D113).
   */
  skies: readonly StorySkyName[];
}) {
  const curtainHeight = layout.height * STORY_MOTION.curtainHeight;
  const size = { width: layout.width, height: layout.height };
  // Each sun stays above the words of the pages (D122: the dawn's touched the first title).
  const sun = { ...size, lowestY: layout.sunLowestY };
  // The deep water is a curtain that comes down from the top and leaves upwards like dawn, by its
  // translation only (motion spec §4); with "reduce motion", it fades.
  const curtain = useAnimatedStyle(() => {
    const night = nightLook(position.get(), marks);
    if (!night.visible) return { opacity: 0, transform: [{ translateY: -curtainHeight }] };
    if (reducedMotion) return { opacity: smooth(night.night), transform: [{ translateY: 0 }] };
    return { opacity: 1, transform: [{ translateY: night.offset * curtainHeight }] };
  });
  // The morning the presentation comes back to after the friends is swapped in under the deep
  // water, then uncovered under the friends' golden hour as it fades on the way to the goal.
  const back = useAnimatedStyle(() => ({
    opacity: position.get() >= marks.recognition ? 1 : 0,
  }));
  // The golden hour of « Lis avec tes proches » (D81): whole on its page, gone on the way to the
  // goal; the curtain uncovers it as the page comes.
  const together = useAnimatedStyle(() => {
    const pos = position.get();
    return {
      opacity: pos >= marks.recognition ? clamp(1 - Math.abs(pos - marks.friends)) : 0,
    };
  });
  const appearance = useAppearance();
  const returnColors = introSkyColors(RETURN_SKY, appearance);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="onboarding-sky">
      {skies.map((name, layer) => (
        <DaySky
          key={`${layer}-${name}`}
          name={name}
          layer={layer}
          sky={sky}
          size={sun}
          testID={layer < PAGE_SKIES.length ? `onboarding-sky-${name}` : 'onboarding-sky-return'}
        />
      ))}
      <Animated.View style={[StyleSheet.absoluteFill, back]} testID="onboarding-sky-back">
        <SkyGradient {...returnColors} />
        <StorySunLight name={RETURN_SKY} {...sun} testID="onboarding-sun-back" />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, together]} testID="onboarding-sky-together">
        <SkyGradient {...togetherSky[appearance]} />
        <StorySunLight name="together" {...sun} testID="onboarding-sun-together" />
      </Animated.View>
      <Animated.View
        style={[styles.curtain, { height: reducedMotion ? layout.height : curtainHeight }, curtain]}
        testID="onboarding-night"
      >
        <View style={{ height: layout.height }} testID="onboarding-deep-water">
          <DeepWater {...size} />
        </View>
        {reducedMotion ? null : (
          <GradientBackdrop name="duskTail" style={{ height: curtainHeight - layout.height }} />
        )}
      </Animated.View>
    </View>
  );
}

/** One sky of the day: whole once the place among the skies has reached it (opacity only). */
function DaySky({
  name,
  layer,
  sky,
  size,
  testID,
}: {
  name: StorySkyName;
  layer: number;
  sky: SharedValue<number>;
  size: { width: number; height: number; lowestY: number };
  testID: string;
}) {
  const colors = introSkyColors(name, useAppearance());
  const style = useAnimatedStyle(() => ({ opacity: skyLayerOpacity(layer, sky.get()) }));
  // Its sun is part of it: the next sky, opaque, covers both as it fades in (one light at a time).
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]} testID={testID}>
      <SkyGradient {...colors} />
      <StorySunLight name={name} {...size} testID={testID.replace('-sky-', '-sun-')} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  curtain: { position: 'absolute', top: 0, start: 0, end: 0 },
});
