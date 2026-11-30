import { useId, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import {
  GradientBackdrop,
  SkyGradient,
  getWritingDirection,
  storySkies,
  storySkyGlow,
  togetherSky,
  useAppearance,
  useColorValues,
  voiceStoryLayout as L,
  type BackdropName,
  type StorySkyName,
} from '@/ui';

import { STORY_MOTION } from '../config';
import { parallaxShift } from '../story-clock';
import { clamp, gardenPresence, nightLook, smooth } from '../story-math';
import { PAGE_SKIES, skyLayerOpacity, skyValueAt } from '../story-skies';
import type { StageProps } from './stage-props';

/**
 * The sky behind the whole first launch (`.sky`). Under everything, one sky per page of the
 * garden's story, like a day (story-skies.ts; D61): they change on a clock when a page is chosen
 * (`sky`, the place among them), never with the finger. Over them, as before, the night of the
 * two voice pages, a curtain that comes down and goes up under the finger (motion spec §4), and
 * the pale paper of friends and settings. Then the soft light behind the garden (`.sun`), as
 * strong as each sky lets it be, and the water light of the dusk (`.dusk-glow`). In dark mode
 * every sky takes its night values.
 *
 * The light behind the garden drifts the least of all the layers as the pages pass: it is the
 * furthest (story-clock.ts).
 */
export function StageSky({
  position,
  pager,
  layout,
  marks,
  reducedMotion,
  sky,
}: StageProps & {
  /** The place among the skies of the pages (story-skies.ts), walked on a clock. */
  sky: SharedValue<number>;
}) {
  const isRightToLeft = getWritingDirection() === 'rtl';
  const glows = useMemo(() => PAGE_SKIES.map((name) => storySkyGlow[name]), []);
  const curtainHeight = layout.height * STORY_MOTION.curtainHeight;
  // The night is a curtain that comes down from the top and leaves upwards like dawn, by its
  // translation only (motion spec §4); with "reduce motion", it fades.
  const curtain = useAnimatedStyle(() => {
    const night = nightLook(position.get(), marks);
    if (!night.visible) return { opacity: 0, transform: [{ translateY: -curtainHeight }] };
    if (reducedMotion) return { opacity: smooth(night.night), transform: [{ translateY: 0 }] };
    return { opacity: 1, transform: [{ translateY: night.offset * curtainHeight }] };
  });
  // The pale paper of friends and settings is swapped in under the full night.
  const plain = useAnimatedStyle(() => ({
    opacity: position.get() >= marks.recognition ? 1 : 0,
  }));
  // Over it, the golden hour of « Lis avec tes proches » (D81): whole on its page, gone on the way
  // to the goal's paper; the night curtain uncovers it as the page comes.
  const together = useAnimatedStyle(() => {
    const pos = position.get();
    return {
      opacity: pos >= marks.recognition ? clamp(1 - Math.abs(pos - marks.friends)) : 0,
    };
  });
  const togetherColors = togetherSky[useAppearance()];
  const glow = useAnimatedStyle(() => {
    const pos = position.get();
    const night = nightLook(pos, marks).night;
    const garden = gardenPresence(pos, marks) * (pos > marks.friends ? 0.6 : 1);
    return {
      opacity: (1 - night) * skyValueAt(glows, sky.get()) * garden,
      transform: [
        {
          translateX: parallaxShift(
            pager.get(),
            STORY_MOTION.skyDepth,
            layout.width,
            isRightToLeft,
            reducedMotion,
          ),
        },
      ],
    };
  });
  const duskGlow = useAnimatedStyle(() => {
    const night = nightLook(position.get(), marks).night;
    return {
      opacity: night * night,
      // The pages turn sideways now: the glow stays at its height (the world does not slide).
      transform: [{ translateY: layout.rosetteY - L.duskGlowSize / 2 }],
    };
  });
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="onboarding-sky">
      {PAGE_SKIES.map((name, layer) => (
        <DaySky key={name} name={name} layer={layer} sky={sky} />
      ))}
      <SkyLayer name="together" style={plain} />
      <Animated.View style={[StyleSheet.absoluteFill, together]} testID="onboarding-sky-together">
        <SkyGradient {...togetherColors} />
      </Animated.View>
      <Animated.View
        style={[styles.curtain, { height: reducedMotion ? layout.height : curtainHeight }, curtain]}
        testID="onboarding-night"
      >
        <GradientBackdrop name="dusk" style={{ height: layout.height }} />
        {reducedMotion ? null : (
          <GradientBackdrop name="duskTail" style={{ height: curtainHeight - layout.height }} />
        )}
      </Animated.View>
      <Animated.View style={[styles.duskGlow, duskGlow]}>
        <Glow role="duskGlow" width={L.duskGlowSize} height={L.duskGlowSize} />
      </Animated.View>
      <Animated.View
        style={[
          styles.glow,
          { top: layout.glowTop, start: (layout.width - L.glowWidth) / 2 },
          glow,
        ]}
      >
        <Glow role="storyGlow" width={L.glowWidth} height={L.glowHeight} />
      </Animated.View>
    </View>
  );
}

/** One sky of the day: whole once the place among the skies has reached it (opacity only). */
function DaySky({
  name,
  layer,
  sky,
}: {
  name: StorySkyName;
  layer: number;
  sky: SharedValue<number>;
}) {
  const colors = storySkies[name][useAppearance()];
  const style = useAnimatedStyle(() => ({ opacity: skyLayerOpacity(layer, sky.get()) }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]} testID={`onboarding-sky-${name}`}>
      <SkyGradient {...colors} />
    </Animated.View>
  );
}

function SkyLayer({
  name,
  style,
}: {
  name: BackdropName;
  style: ReturnType<typeof useAnimatedStyle>;
}) {
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <GradientBackdrop name={name} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

/** A soft round light, fading from its centre to nothing (a radial gradient of one colour). */
function Glow({
  role,
  width,
  height,
}: {
  role: 'storyGlow' | 'duskGlow';
  width: number;
  height: number;
}) {
  const colors = useColorValues();
  const id = `glow-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={colors[role]} stopOpacity={1} />
          <Stop offset="0.55" stopColor={colors[role]} stopOpacity={0.37} />
          <Stop offset="1" stopColor={colors[role]} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={width / 2} cy={height / 2} rx={width / 2} ry={height / 2} fill={`url(#${id})`} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  glow: { position: 'absolute', width: L.glowWidth, height: L.glowHeight },
  curtain: { position: 'absolute', top: 0, start: 0, end: 0 },
  duskGlow: {
    position: 'absolute',
    top: 0,
    alignSelf: 'center',
    width: L.duskGlowSize,
    height: L.duskGlowSize,
  },
});
