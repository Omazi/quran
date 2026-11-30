import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { GARDEN_PICTURE_PIXELS } from '@/features/garden';
import { droughtLeafColors, useColorValues, voiceStoryLayout as L } from '@/ui';

import { STORY_MOTION } from '../config';
import { earthPoint } from '../earth';
import { clamp, mix, type StoryMarks } from '../story-math';
import type { StageProps } from './stage-props';

/**
 * What falls into the garden of the story (D81; ui-complet chapter 2, change 3: « une page
 * tournée, une goutte : la cause se voit »): a drop of the recited line falls into the garden while
 * it grows under the finger, one at a time, and leaves fall from the drying trees. The thread of
 * thirty-six bars that ran under the garden (the equaliser) is gone: the gold pill on the word
 * says where the voice is. With "reduce motion", nothing falls.
 */
export function StoryParticles(stage: StageProps) {
  if (stage.reducedMotion) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="onboarding-particles">
      <Droplets {...stage} />
      <Leaves {...stage} />
    </View>
  );
}

/** A number from 0 to 1 that depends only on its inputs: each droplet's path is fixed per cycle. */
function hash(a: number, b: number, salt: number): number {
  'worklet';
  const value = Math.sin(a * 12.9898 + b * 78.233 + salt * 37.719) * 43758.5453;
  return value - Math.floor(value);
}

/** True while the garden grows under the finger: over the five pages, and into the revival. */
function isGrowing(position: number, marks: StoryMarks): boolean {
  'worklet';
  const edge = STORY_MOTION.growingEdge;
  return (
    (position > 0 && position < marks.complete + edge) ||
    (position > marks.dead && position < marks.revival + edge)
  );
}

/**
 * The drop of the recitation that falls from the line into the garden while it grows. Each
 * droplet follows its own path, fixed per cycle, so nothing is kept from frame to frame.
 */
function Droplets(stage: StageProps) {
  return (
    <>
      {Array.from({ length: STORY_MOTION.dropletCount }, (_, index) => (
        <Droplet key={index} index={index} {...stage} />
      ))}
    </>
  );
}

function Droplet({ index, position, engine, layout, marks }: StageProps & { index: number }) {
  const colors = useColorValues();
  const m = STORY_MOTION;
  const isGold = hash(index, 0, 9) < m.dropletGoldShare;
  const style = useAnimatedStyle(() => {
    const pos = position.get();
    if (!isGrowing(pos, marks)) return { opacity: 0 };
    const life = m.dropletLifeS + hash(index, 0, 1) * m.dropletLifeRangeS;
    const time = engine.clock.get() + hash(index, 0, 2) * life;
    const cycle = Math.floor(time / life);
    const t = time / life - cycle;
    // How many droplets the finger's speed keeps in the air (70 a second, `spawnAcc`).
    // One drop in the air at a time, while the finger turns a page of the growing garden.
    const alive = engine.speed.get() * 70 * (m.dropletLifeS + m.dropletLifeRangeS / 2);
    const shown = clamp(Math.min(1, alive) - index);
    const bar = Math.floor(hash(index, cycle, 3) * L.waveBars);
    const sx = layout.width / 2 + (bar - (L.waveBars - 1) / 2) * L.waveStep;
    // From the recited line, above the garden (D81), down into it.
    const sy = layout.verseTop + L.verseLineHeight;
    const tx = layout.width / 2 + (hash(index, cycle, 4) - 0.5) * layout.garden.width * 0.62;
    const ty = layout.garden.top + layout.garden.height * (0.3 + hash(index, cycle, 5) * 0.42);
    const cx = mix(sx, tx, 0.5) + (hash(index, cycle, 6) - 0.5) * m.dropletSpread;
    const cy = mix(sy, ty, 0.3) - hash(index, cycle, 7) * m.dropletArcRange;
    // It falls: slow at first, faster as it goes (gravity, `motion.gravity` in spirit).
    const u = t * t;
    const iu = 1 - u;
    const x = iu * iu * sx + 2 * iu * u * cx + u * u * tx;
    const y = iu * iu * sy + 2 * iu * u * cy + u * u * ty;
    const size = (L.dropletSize + hash(index, cycle, 8) * L.dropletSizeRange) * (1 - t * 0.4);
    return {
      opacity: Math.sin(Math.PI * t) * m.dropletOpacity * shown,
      transform: [
        { translateX: x - L.dropletBox / 2 },
        { translateY: y - L.dropletBox / 2 },
        { scale: (2 * size) / L.dropletBox },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        styles.droplet,
        { backgroundColor: isGold ? colors.voiceGold : colors.waterFill },
        style,
      ]}
    />
  );
}

/**
 * Leaves that fall from the drying trees (`leaves`): a few at rest, more when the finger moves.
 * Each leaf starts over a planting bed of the earth's top, sways and turns as it falls.
 */
function Leaves(stage: StageProps) {
  return (
    <>
      {Array.from({ length: STORY_MOTION.leafCount }, (_, index) => (
        <Leaf key={index} index={index} {...stage} />
      ))}
    </>
  );
}

function Leaf({ index, position, engine, layout }: StageProps & { index: number }) {
  const m = STORY_MOTION;
  const color = droughtLeafColors[index % droughtLeafColors.length];
  const scale = layout.garden.width / GARDEN_PICTURE_PIXELS.width;
  const style = useAnimatedStyle(() => {
    const pos = position.get();
    if (pos <= m.leafFrom || pos >= m.leafTo) return { opacity: 0 };
    const life = m.leafLifeS + hash(index, 0, 11) * m.leafLifeRangeS;
    const time = engine.clock.get() + hash(index, 0, 12) * life;
    const cycle = Math.floor(time / life);
    const t = (time / life - cycle) * life;
    const steady = pos > m.leafSteadyFrom && pos < m.leafSteadyTo ? m.leafSteady * m.leafCount : 0;
    const alive = engine.speed.get() * 34 * life + steady;
    const shown = clamp(alive - index);
    const u = 0.08 + hash(index, cycle, 13) * 0.84;
    const v = 0.08 + hash(index, cycle, 14) * 0.84;
    const { top, right, left } = EARTH;
    const px = top[0] + u * (right[0] - top[0]) + v * (left[0] - top[0]);
    const py = top[1] + u * (right[1] - top[1]) + v * (left[1] - top[1]);
    const sway = 1.6 + hash(index, cycle, 15) * 1.8;
    const phase = hash(index, cycle, 16) * Math.PI * 2;
    const x = layout.garden.left + px * scale + Math.sin(t * sway + phase) * L.leafSway;
    const y =
      layout.garden.top +
      (py - m.leafStartAbove - hash(index, cycle, 17) * m.leafStartRange) * scale +
      (m.leafFall + hash(index, cycle, 18) * m.leafFallRange) * t;
    const turn =
      hash(index, cycle, 19) * Math.PI * 2 +
      (hash(index, cycle, 20) - 0.5) * 4 * t +
      Math.sin(t * sway) * 0.6;
    const size = L.leafSize + hash(index, cycle, 21) * L.leafSizeRange;
    const opacity = Math.min(1, t * 3) * (1 - Math.pow(t / life, 3)) * m.leafOpacity * shown;
    return {
      opacity,
      transform: [
        { translateX: x - L.leafBox / 2 },
        { translateY: y - L.leafBox / 4 },
        { rotate: `${turn}rad` },
        { scaleX: (2 * size) / L.leafBox },
        { scaleY: ((2 * size) / L.leafBox) * (0.55 + 0.45 * Math.abs(Math.cos(t * sway))) },
      ],
    };
  });
  return <Animated.View style={[styles.leaf, { backgroundColor: color }, style]} />;
}

/** The earth's top corners, as plain numbers for the UI thread (`earthPoint` reads the same). */
const EARTH = {
  top: earthPoint(0, 0),
  right: earthPoint(1, 0),
  left: earthPoint(0, 1),
};

const styles = StyleSheet.create({
  droplet: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: L.dropletBox,
    height: L.dropletBox,
    borderRadius: L.dropletBox / 2,
  },
  leaf: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: L.leafBox,
    height: L.leafBox / 2,
    borderRadius: L.leafBox / 2,
  },
});
