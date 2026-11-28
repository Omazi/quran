import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, type ColorValue } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  FeGaussianBlur,
  Filter,
  G,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import type { Unsubscribe } from '@/domain/listening';

import { ROSETTE_GEOMETRY, ROSETTE_MOTION, ROSETTE_OPACITY } from '../config';
import {
  HEARTBEAT,
  beatsBetween,
  bloomAmount,
  goldRippleLook,
  heartbeatLook,
  rippleLook,
  type Beat,
} from './heartbeat';
import { heartTips, insidePath, petalPath, rosetteFrame, starPath } from './rosette-geometry';
import {
  advance,
  createRosetteMotion,
  isGoldSlot,
  lineOpacities,
  petalAppearance,
  receiveLevel,
  rosetteScale,
  type Appearance,
  type LineOpacities,
  type RosetteMotion,
} from './rosette-motion';
import { useRosetteColors, type RosetteColors } from './use-rosette-colors';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Room around the outer star for its light, which spreads about three blur radii. */
const GLOW_ROOM = ROSETTE_OPACITY.dark.glowBlur * 3;

/** A path that draws nothing, for an empty petal slot. */
const NO_PATH = 'M0 0';

export interface RosetteProps {
  /** Size of the whole screen: the rosette is placed and sized from it, as in the prototype. */
  readonly width: number;
  readonly height: number;
  /** Subscribes to the level of the voice, 0 to 1 (`SpeechEngine.onLevel`). */
  readonly subscribeToLevel: (listener: (level: number) => void) => Unsubscribe;
  /** No petal leaves and nothing grows; the voice only lights the lines (D29). */
  readonly reducedMotion: boolean;
  /**
   * Whether the microphone is open. Before (the model loading), the rosette is dim and still;
   * it lights up when the phone listens. Default true.
   */
  readonly isLive?: boolean;
  /**
   * Where the star is, when it is not where the listening screen puts it (the centre and radius,
   * in points of the box above). The first launch shows the rosette in a smaller box.
   */
  readonly frame?: { readonly cx: number; readonly cy: number; readonly radius: number };
  /**
   * Draws the rosette with the values of one appearance whatever the device's: the first launch
   * shows it on its dusk sky, dark in both, so it takes its night values there (D27, D29).
   */
  readonly appearance?: Appearance;
  /**
   * Listening as a heartbeat (owner, 27 November 2026; maquette-wow MOTION-SPEC.md §1): two close
   * beats then a rest, a punch of the scale and a ripple per beat. The voice still lights the
   * lines; no petals.
   */
  readonly heartbeat?: boolean;
  /** The passage is found: the beat stops and the rosette blooms in gold (MOTION-SPEC.md §2). */
  readonly isFound?: boolean;
  /** Each beat as it starts (0 the strong one, 1 the lighter): the screen plays its haptic. */
  readonly onBeat?: (beat: Beat) => void;
  readonly testID?: string;
}

/** The heartbeat's own clock and its ripples, kept on the UI thread. */
interface BeatState {
  ms: number;
  /** Milliseconds since the found bloom started, or −1. */
  bloomSince: number;
  /** A ring of ripples: when each was born on the beat clock (−∞ when empty) and how strong. */
  ripples: { bornMs: number; amplitude: number; index: number }[];
  next: number;
}

/** Ripples alive at once: one per beat lasts 950 ms, at most two beats in that time. */
const RIPPLE_SLOTS = 3;

function createBeatState(): BeatState {
  return {
    ms: 0,
    bloomSince: -1,
    ripples: Array.from({ length: RIPPLE_SLOTS }, () => ({
      bornMs: Number.NEGATIVE_INFINITY,
      amplitude: 0,
      index: 0,
    })),
    next: 0,
  };
}

/**
 * The listening rosette (D27, D29): the eight-pointed star of the hizb quarters, whose lines
 * light up with the voice and from which petals leave at each breath.
 *
 * Everything that moves is computed on the UI thread (`useFrameCallback`): the JavaScript thread
 * only passes the levels on. The stars are drawn once and only their opacity and size change,
 * which the system does without redrawing them; the petals are the only paths redrawn at each
 * frame. Decorative: screen readers never reach it, the screen announces its state instead.
 */
export function Rosette({
  width,
  height,
  subscribeToLevel,
  reducedMotion,
  isLive = true,
  frame,
  appearance,
  heartbeat = false,
  isFound = false,
  onBeat,
  testID,
}: RosetteProps) {
  const colors = useRosetteColors(appearance);
  const [initialMotion] = useState(createRosetteMotion);
  const motion = useSharedValue<RosetteMotion>(initialMotion);
  const inbox = useSharedValue<number[]>([]);
  const allowPetals = !reducedMotion && isLive && !heartbeat;
  const [initialBeat] = useState(createBeatState);
  const beat = useSharedValue<BeatState>(initialBeat);
  const isBeating = heartbeat && isLive;
  const found = useSharedValue(isFound);
  useEffect(() => {
    found.set(isFound);
  }, [found, isFound]);
  // The latest callback, read when a beat starts (a ref: the frame callback is not rebuilt).
  const beatListener = useRef(onBeat);
  useEffect(() => {
    beatListener.current = onBeat;
  }, [onBeat]);
  const emitBeat = (index: number, amplitude: number) => {
    beatListener.current?.({ index, amplitude });
  };
  const liveness = useSharedValue(isLive ? 1 : ROSETTE_MOTION.notLiveOpacity);

  useEffect(() => {
    // A state change, faded: also with reduced motion (an opacity, not a movement).
    liveness.set(
      withTiming(isLive ? 1 : ROSETTE_MOTION.notLiveOpacity, {
        duration: ROSETTE_MOTION.liveFadeMs,
        easing: Easing.bezier(...ROSETTE_MOTION.liveFadeCurve),
      }),
    );
  }, [isLive, liveness]);
  const livenessStyle = useAnimatedStyle(() => ({ opacity: liveness.get() }));

  useEffect(
    () =>
      subscribeToLevel((level) => {
        inbox.modify((samples) => {
          'worklet';
          samples.push(level);
          return samples;
        });
      }),
    [subscribeToLevel, inbox],
  );

  useFrameCallback((frame) => {
    'worklet';
    const samples = inbox.get();
    if (samples.length > 0) inbox.set([]);
    const seconds = (frame.timeSincePreviousFrame ?? 0) / 1000;
    motion.modify((state) => {
      'worklet';
      for (const sample of samples) receiveLevel(state, sample, allowPetals);
      advance(state, seconds, allowPetals);
      return state;
    });
    if (!heartbeat) return;
    beat.modify((state) => {
      'worklet';
      const step = seconds * 1000;
      if (found.get()) {
        state.bloomSince = state.bloomSince < 0 ? 0 : state.bloomSince + step;
        return state;
      }
      state.bloomSince = -1;
      if (!isBeating) return state;
      const before = state.ms;
      state.ms += step;
      for (const started of beatsBetween(before === 0 ? -1 : before, state.ms)) {
        if (!reducedMotion) {
          const slot = state.ripples[state.next];
          if (slot !== undefined) {
            slot.bornMs = state.ms;
            slot.amplitude = started.amplitude;
            slot.index = started.index;
          }
          state.next = (state.next + 1) % state.ripples.length;
          scheduleOnRN(emitBeat, started.index, started.amplitude);
        }
      }
      return state;
    });
  });

  if (width <= 0 || height <= 0) return null;
  const { cx, cy, radius } = frame ?? rosetteFrame(width, height);
  const side = 2 * (radius + GLOW_ROOM);
  // Centred, so the same from either edge: `start` keeps it right in both writing directions.
  const box = { start: cx - side / 2, top: cy - side / 2, width: side, height: side };
  const centre = side / 2;
  const layer = {
    motion,
    beat: heartbeat ? beat : null,
    appearance: colors.appearance,
    reducedMotion,
    box,
  };
  const isNight = colors.appearance === 'dark';

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, livenessStyle]}
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={testID}
    >
      {isNight ? (
        <Layer {...layer} family="glow" testID="rosette-glow">
          <Defs>
            <Filter
              id="rosette-glow"
              filterUnits="userSpaceOnUse"
              x={0}
              y={0}
              width={side}
              height={side}
            >
              <FeGaussianBlur stdDeviation={ROSETTE_OPACITY.dark.glowBlur} />
            </Filter>
          </Defs>
          <G filter="url(#rosette-glow)" fill="none" stroke={colors.water} strokeLinejoin="round">
            <Path
              d={starPath(centre, centre, radius * ROSETTE_GEOMETRY.inner)}
              strokeWidth={ROSETTE_OPACITY.dark.heartGlowWidth}
            />
            <Path
              d={starPath(centre, centre, radius)}
              strokeWidth={ROSETTE_OPACITY.dark.outerGlowWidth}
            />
          </G>
        </Layer>
      ) : null}
      {allowPetals ? (
        // Sized explicitly: a canvas sized by its style alone falls back to a small default on
        // the web, and the petals, which grow far past the star, would be cut.
        <Svg width={width} height={height} style={StyleSheet.absoluteFill} testID="rosette-petals">
          {Array.from({ length: ROSETTE_MOTION.maxPetals }, (_, index) => (
            <Petal
              key={index}
              index={index}
              motion={motion}
              cx={cx}
              cy={cy}
              radius={radius}
              colors={colors}
            />
          ))}
        </Svg>
      ) : null}
      {heartbeat && !reducedMotion ? (
        <Svg width={width} height={height} style={StyleSheet.absoluteFill} testID="rosette-ripples">
          {Array.from({ length: RIPPLE_SLOTS }, (_, index) => (
            <Ripple
              key={`beat-${index}`}
              slot={index}
              kind="beat"
              beat={beat}
              cx={cx}
              cy={cy}
              radius={radius}
              colors={colors}
            />
          ))}
          {HEARTBEAT.goldRipples.map((_, index) => (
            <Ripple
              key={`gold-${index}`}
              slot={index}
              kind="gold"
              beat={beat}
              cx={cx}
              cy={cy}
              radius={radius}
              colors={colors}
            />
          ))}
        </Svg>
      ) : null}
      {heartbeat ? (
        // The gold light of the found moment, over the water glow, as strong as the bloom.
        <Layer {...layer} family="bloom" testID="rosette-bloom">
          <G fill="none" stroke={colors.gold} strokeLinejoin="round">
            <Path
              d={starPath(centre, centre, radius)}
              strokeWidth={ROSETTE_GEOMETRY.outerWidth * 2}
            />
            <Path
              d={starPath(centre, centre, radius * ROSETTE_GEOMETRY.inner)}
              strokeWidth={ROSETTE_GEOMETRY.heartWidth * 1.5}
            />
          </G>
        </Layer>
      ) : null}
      <Layer {...layer} family="inside" testID="rosette-inside">
        <Path
          d={insidePath(centre, centre, radius)}
          fill="none"
          stroke={colors.gold}
          strokeWidth={ROSETTE_GEOMETRY.insideWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Layer>
      <Layer {...layer} family="outer" testID="rosette-outer">
        <Path
          d={starPath(centre, centre, radius)}
          fill="none"
          stroke={colors.water}
          strokeWidth={ROSETTE_GEOMETRY.outerWidth}
          strokeLinejoin="round"
        />
      </Layer>
      <Layer {...layer} family="heart" testID="rosette-heart">
        <Path
          d={starPath(centre, centre, radius * ROSETTE_GEOMETRY.inner)}
          fill="none"
          stroke={colors.heart}
          strokeWidth={ROSETTE_GEOMETRY.heartWidth}
          strokeLinejoin="round"
        />
      </Layer>
      {isNight ? (
        <Layer {...layer} family="nodes" testID="rosette-nodes">
          <Defs>
            <RadialGradient id="rosette-node">
              <Stop offset={0} stopColor={colors.heart} stopOpacity={1} />
              <Stop offset={1} stopColor={colors.heart} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          {heartTips(centre, centre, radius).map((tip, index) => (
            <Circle
              key={index}
              cx={tip.x}
              cy={tip.y}
              r={ROSETTE_GEOMETRY.nodeRadius}
              fill="url(#rosette-node)"
            />
          ))}
        </Layer>
      ) : null}
    </Animated.View>
  );
}

interface LayerProps {
  readonly motion: SharedValue<RosetteMotion>;
  /** The heartbeat, when the rosette beats; null when it follows the voice only. */
  readonly beat: SharedValue<BeatState> | null;
  readonly appearance: Appearance;
  readonly reducedMotion: boolean;
  /** A family of lines, or the gold light of the found bloom. */
  readonly family: keyof LineOpacities | 'bloom';
  readonly box: { start: number; top: number; width: number; height: number };
  readonly children: ReactNode;
  readonly testID: string;
}

/** One family of lines, drawn once; the voice changes its opacity and its size only. */
function Layer({
  motion,
  beat,
  appearance,
  reducedMotion,
  family,
  box,
  children,
  testID,
}: LayerProps) {
  const style = useAnimatedStyle(() => {
    const { level, time } = motion.get();
    const voiceScale = rosetteScale(level, reducedMotion, time);
    if (beat === null) {
      return {
        opacity:
          family === 'bloom' ? 0 : lineOpacities(level, time, appearance, reducedMotion)[family],
        transform: [{ scale: voiceScale }],
      };
    }
    const state = beat.get();
    const look = heartbeatLook(state.ms, state.bloomSince, reducedMotion);
    const lines = lineOpacities(level, time, appearance, reducedMotion);
    let opacity = 0;
    if (family === 'bloom') opacity = bloomAmount(state.bloomSince);
    else if (family === 'glow') opacity = Math.min(1, look.glow);
    else if (family === 'inside') opacity = Math.min(1, Math.max(lines.inside, look.inside));
    else if (family === 'nodes')
      opacity = Math.min(1, lines.nodes + look.glow - HEARTBEAT.glowRest);
    else opacity = lines[family];
    return { opacity, transform: [{ scale: voiceScale * look.scale }] };
  });
  return (
    <Animated.View style={[styles.layer, box, style]} testID={testID}>
      <Svg width={box.width} height={box.height}>
        {children}
      </Svg>
    </Animated.View>
  );
}

interface PetalProps {
  readonly index: number;
  readonly motion: SharedValue<RosetteMotion>;
  readonly cx: number;
  readonly cy: number;
  readonly radius: number;
  readonly colors: RosetteColors;
}

/** One slot of the ring of petals, redrawn at each frame from the motion. */
function Petal({ index, motion, cx, cy, radius, colors }: PetalProps) {
  const isGold = isGoldSlot(index);
  const opacities = ROSETTE_OPACITY[colors.appearance];
  const share = isGold ? opacities.goldPetal : opacities.waterPetal;
  const animatedProps = useAnimatedProps(() => {
    const state = motion.get();
    const slot = state.slots[index];
    const look = slot === undefined ? null : petalAppearance(slot, state.time);
    if (look === null || look.opacity <= 0) return { d: NO_PATH, strokeOpacity: 0, strokeWidth: 0 };
    const size = radius * look.scale * rosetteScale(state.level, false, state.time);
    return {
      d: petalPath(cx, cy, size, look.roundness),
      strokeOpacity: look.opacity * share,
      strokeWidth: look.width,
    };
  });
  return (
    <AnimatedPath
      animatedProps={animatedProps}
      fill="none"
      stroke={isGold ? colors.gold : colors.water}
      strokeLinejoin="round"
      testID={`rosette-petal-${index}`}
    />
  );
}

interface RippleProps {
  readonly slot: number;
  /** A beat's ripple (heart, then water colour) or one of the found moment's gold ripples. */
  readonly kind: 'beat' | 'gold';
  readonly beat: SharedValue<BeatState>;
  readonly cx: number;
  readonly cy: number;
  readonly radius: number;
  readonly colors: RosetteColors;
}

/** One ripple: the outer star growing and fading, redrawn at each frame from the heartbeat. */
function Ripple({ slot, kind, beat, cx, cy, radius, colors }: RippleProps) {
  const animatedProps = useAnimatedProps<{
    d: string;
    stroke: ColorValue;
    strokeOpacity: number;
    strokeWidth: number;
  }>(() => {
    const state = beat.get();
    let look = null;
    let stroke: ColorValue = colors.gold;
    if (kind === 'gold') {
      look = goldRippleLook(slot, state.bloomSince);
    } else {
      const ripple = state.ripples[slot];
      if (ripple !== undefined) {
        look = rippleLook(state.ms - ripple.bornMs, ripple.amplitude);
        stroke = ripple.index === 0 ? colors.heart : colors.water;
      }
    }
    if (look === null || look.opacity <= 0) {
      return { d: NO_PATH, stroke, strokeOpacity: 0, strokeWidth: 0 };
    }
    return {
      d: starPath(cx, cy, radius * look.scale),
      stroke,
      strokeOpacity: look.opacity,
      strokeWidth: look.width,
    };
  });
  return (
    <AnimatedPath
      animatedProps={animatedProps}
      fill="none"
      stroke={colors.heart}
      strokeLinejoin="round"
      testID={`rosette-ripple-${kind}-${slot}`}
    />
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute' },
});
