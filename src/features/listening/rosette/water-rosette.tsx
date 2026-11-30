import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  FeGaussianBlur,
  Filter,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';

import { waterRosetteColors } from '@/ui/listening-tokens';

import { DEEP_LISTENING } from '../config';
import { facetsPath, starPath } from './rosette-geometry';

type Ink = keyof typeof waterRosetteColors;

const {
  units,
  box,
  innerShare,
  haloReach,
  haloByLevel,
  rings: RING_COUNT,
  ringsWhenFound,
  ringStep,
  ringStepByLevel,
} = DEEP_LISTENING;

/** The paths, in the drawing's units, drawn once. */
const OUTER = starPath(0, 0, units);
const INNER = starPath(0, 0, units * innerShare);
const FACETS = facetsPath(units, units * innerShare);
/** The light's reach at full voice: its box. */
const HALO_BOX = haloReach + haloByLevel;
const RING_INDEXES = Array.from({ length: RING_COUNT }, (_, index) => index + 1);

export interface WaterRosetteProps {
  /** Radius of the outer star, in points: 125 on the listening screen (a star 250 points wide). */
  readonly starRadius: number;
  /** The voice's level as drawn, 0 to 1 (`useVoiceLevel`), or a constant for a still rosette. */
  readonly level: SharedValue<number>;
  /** 0: lines of water; 1: the passage is found, lines of gold. */
  readonly found: SharedValue<number>;
  /** With Reduce Motion the rings keep their size; only their light follows the voice. */
  readonly reducedMotion: boolean;
  readonly testID?: string;
}

/**
 * The rosette of the deep water (D89; award mockup `K.rosette`): the owner's eight-pointed star
 * inside an eight-pointed star, in lines of water lit from one corner, thin gold lines inside, a
 * blurred light on the stars and a light behind. Four rings, the outer star turned by 22.5° each,
 * open with the voice: their size and light follow one shared value, frame by frame. Found, the
 * lines turn to gold (two inks cross-fade) and two rings remain.
 *
 * Every layer is drawn once with `react-native-svg`; only the opacity and the scale of the views
 * that hold them change (animate skill › step 4: transform and opacity, on the UI thread).
 * Decorative: screen readers never reach it, the screen announces its state in words.
 */
export function WaterRosette({
  starRadius,
  level,
  found,
  reducedMotion,
  testID,
}: WaterRosetteProps) {
  // Points per unit of the drawing.
  const scale = starRadius / units;
  const size = box * 2 * scale;
  const haloSize = HALO_BOX * 2 * scale;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size }}
      testID={testID}
    >
      <HaloLayer ink="water" size={haloSize} outer={size} level={level} found={found} />
      <HaloLayer ink="gold" size={haloSize} outer={size} level={level} found={found} />
      {RING_INDEXES.map((index) => (
        <RingLayer
          key={index}
          index={index}
          size={size}
          outer={size}
          level={level}
          found={found}
          reducedMotion={reducedMotion}
        />
      ))}
      <InkLayer ink="water" size={size} level={level} found={found} />
      <InkLayer ink="gold" size={size} level={level} found={found} />
    </View>
  );
}

/** How much of an ink shows: water until found, then gold. */
function inkShare(ink: Ink, found: number): number {
  'worklet';
  return ink === 'gold' ? found : 1 - found;
}

function LineGradient({ id, ink }: { id: string; ink: Ink }) {
  const colors = waterRosetteColors[ink];
  return (
    <LinearGradient
      id={id}
      x1={-units}
      y1={-units}
      x2={units}
      y2={units}
      gradientUnits="userSpaceOnUse"
    >
      <Stop offset={0} stopColor={colors.lineFrom} />
      <Stop offset={1} stopColor={colors.lineTo} />
    </LinearGradient>
  );
}

/** The light behind the star: drawn at full voice, scaled and faded to the voice's level. */
function HaloLayer({
  ink,
  size,
  outer,
  level,
  found,
}: {
  ink: Ink;
  size: number;
  outer: number;
  level: SharedValue<number>;
  found: SharedValue<number>;
}) {
  const colors = waterRosetteColors[ink];
  const full = DEEP_LISTENING.haloCentreOpacity + DEEP_LISTENING.haloCentreByLevel;
  const style = useAnimatedStyle(() => {
    const voice = level.get();
    return {
      opacity:
        ((DEEP_LISTENING.haloCentreOpacity + DEEP_LISTENING.haloCentreByLevel * voice) / full) *
        inkShare(ink, found.get()),
      transform: [{ scale: (haloReach + haloByLevel * voice) / HALO_BOX }],
    };
  });
  const id = `halo-${ink}`;
  return (
    <Animated.View style={[styles.layer, centred(size, outer), style]}>
      <Svg
        width={size}
        height={size}
        viewBox={`${-HALO_BOX} ${-HALO_BOX} ${HALO_BOX * 2} ${HALO_BOX * 2}`}
      >
        <Defs>
          <RadialGradient id={id} cx={0} cy={0} r={HALO_BOX} gradientUnits="userSpaceOnUse">
            <Stop offset={0} stopColor={colors.haloCentre} stopOpacity={full} />
            <Stop
              offset={0.55}
              stopColor={colors.haloMiddle}
              stopOpacity={DEEP_LISTENING.haloMiddleOpacity + DEEP_LISTENING.haloMiddleByLevel}
            />
            <Stop offset={1} stopColor={colors.haloEdge} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle r={HALO_BOX} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

/** One ring: the outer star turned by 22.5° times its rank, larger and fainter with each rank. */
function RingLayer({
  index,
  size,
  outer,
  level,
  found,
  reducedMotion,
}: {
  index: number;
  size: number;
  outer: number;
  level: SharedValue<number>;
  found: SharedValue<number>;
  reducedMotion: boolean;
}) {
  // Its stroke keeps about the weight of the star's lines once the ring is scaled.
  const restScale = 1 + index * (ringStep + ringStepByLevel * DEEP_LISTENING.reducedRingLevel);
  const fadesWhenFound = index > ringsWhenFound;
  const style = useAnimatedStyle(() => {
    const voice = level.get();
    const sizeLevel = reducedMotion ? DEEP_LISTENING.reducedRingLevel : voice;
    const strength = Math.max(
      0,
      (DEEP_LISTENING.ringOpacity - index * DEEP_LISTENING.ringOpacityStep) *
        (DEEP_LISTENING.ringOpacityFloor + DEEP_LISTENING.ringOpacityByLevel * voice),
    );
    return {
      opacity: strength * (fadesWhenFound ? 1 - found.get() : 1),
      transform: [{ scale: 1 + index * (ringStep + ringStepByLevel * sizeLevel) }],
    };
  });
  const id = `ring-${index}`;
  return (
    <Animated.View
      style={[styles.layer, centred(size, outer), style]}
      testID={`water-rosette-ring-${index}`}
    >
      <Svg width={size} height={size} viewBox={`${-box} ${-box} ${box * 2} ${box * 2}`}>
        <Defs>
          <LineGradient id={id} ink="water" />
        </Defs>
        <Path
          d={OUTER}
          rotation={index * 22.5}
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth={DEEP_LISTENING.ringWidth / restScale}
          strokeLinejoin="round"
        />
      </Svg>
    </Animated.View>
  );
}

/** The star in one ink: the blurred light on its lines, then the lines themselves. */
function InkLayer({
  ink,
  size,
  level,
  found,
}: {
  ink: Ink;
  size: number;
  level: SharedValue<number>;
  found: SharedValue<number>;
}) {
  const colors = waterRosetteColors[ink];
  const glowStyle = useAnimatedStyle(() => ({
    opacity:
      (DEEP_LISTENING.glow + DEEP_LISTENING.glowByLevel * level.get()) * inkShare(ink, found.get()),
  }));
  const linesStyle = useAnimatedStyle(() => ({ opacity: inkShare(ink, found.get()) }));
  const viewBox = `${-box} ${-box} ${box * 2} ${box * 2}`;
  const glowId = `glow-${ink}`;
  const lineId = `line-${ink}`;
  return (
    <>
      <Animated.View style={[styles.layer, centred(size, size), glowStyle]}>
        <Svg width={size} height={size} viewBox={viewBox}>
          <Defs>
            <LineGradient id={`${lineId}-glow`} ink={ink} />
            <Filter id={glowId} x="-50%" y="-50%" width="200%" height="200%">
              <FeGaussianBlur stdDeviation={DEEP_LISTENING.glowBlur} />
            </Filter>
          </Defs>
          <G filter={`url(#${glowId})`}>
            <Path
              d={`${OUTER}${INNER}`}
              fill="none"
              stroke={`url(#${lineId}-glow)`}
              strokeWidth={DEEP_LISTENING.glowWidth}
              strokeLinejoin="round"
            />
          </G>
        </Svg>
      </Animated.View>
      <Animated.View
        style={[styles.layer, centred(size, size), linesStyle]}
        testID={`water-rosette-lines-${ink}`}
      >
        <Svg width={size} height={size} viewBox={viewBox}>
          <Defs>
            <LineGradient id={lineId} ink={ink} />
          </Defs>
          <Path
            d={FACETS}
            fill="none"
            stroke={colors.facets}
            strokeWidth={DEEP_LISTENING.facetsWidth}
            strokeOpacity={DEEP_LISTENING.facetsOpacity}
          />
          <Path
            d={`${OUTER}${INNER}`}
            fill="none"
            stroke={`url(#${lineId})`}
            strokeWidth={DEEP_LISTENING.lineWidth}
            strokeLinejoin="round"
          />
        </Svg>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute' },
});

/** A layer of `size` points centred in the rosette's box of `outer` points. */
function centred(size: number, outer: number) {
  const offset = (outer - size) / 2;
  return { width: size, height: size, top: offset, start: offset };
}
