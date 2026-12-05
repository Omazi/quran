import { useId } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { launchInk } from '@/ui';

import { easeOut, lerp, spring, type LaunchFrame } from './launch-timeline';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** The radius of the opening when the ripple starts, in points (mockup: 6). */
const HOLE_FROM = 6;
/** The ring views are drawn at this radius and scaled: transform only (animate skill › 4). */
const RING_BASE = 200;

export interface RippleGeometry {
  /** Where the drop lands, in points of the screen. */
  readonly x: number;
  readonly y: number;
  /** From there to past the farthest corner of the screen. */
  readonly reach: number;
  readonly width: number;
  readonly height: number;
}

/** The radius of the opening for a frame, in points (0: the water is whole). */
export function holeRadius(front: number, reach: number): number {
  'worklet';
  return front > 0 ? lerp(HOLE_FROM, reach, front) : 0;
}

/**
 * The water with its opening (mockup: the water's radial mask). A circle whose line is wider than
 * the screen: its inner edge is the opening, so only the radius changes from frame to frame. The
 * light in the water (`pool`) is the same circle in a gradient, coming as the pen starts.
 */
function OpenWater({
  frame,
  at,
  water,
  pool,
}: {
  frame: SharedValue<LaunchFrame>;
  at: RippleGeometry;
  water: string;
  pool: string;
}) {
  const id = `launch-pool-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  const line = 2 * at.reach;
  const reach = at.reach;
  const flat = useAnimatedProps(() => ({ r: holeRadius(frame.get().front, reach) + line / 2 }));
  const lit = useAnimatedProps(() => {
    const { front, pool: shown } = frame.get();
    return { r: holeRadius(front, reach) + line / 2, strokeOpacity: shown };
  });
  // The threshold's water rises as a disc first (`RisingWater`); this one takes over once it
  // covers the screen (D113). The launch starts on it.
  const veil = useAnimatedStyle(() => {
    const f = frame.get();
    return { opacity: f.rise >= 1 ? f.overlayOpacity : 0 };
  });
  const shape = launchInk.poolShape;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, veil]} pointerEvents="none">
      <Svg width={at.width} height={at.height}>
        <Defs>
          <RadialGradient
            id={id}
            gradientUnits="userSpaceOnUse"
            cx={at.width * shape.cx}
            cy={at.height * shape.cy}
            rx={at.width * shape.rxOfWidth}
            ry={at.height * shape.ryOfHeight}
          >
            <Stop offset={0} stopColor={pool} />
            <Stop offset={shape.waterFrom} stopColor={water} />
            <Stop offset={1} stopColor={water} />
          </RadialGradient>
        </Defs>
        <AnimatedCircle
          cx={at.x}
          cy={at.y}
          fill="none"
          stroke={water}
          strokeWidth={line}
          animatedProps={flat}
        />
        <AnimatedCircle
          cx={at.x}
          cy={at.y}
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth={line}
          animatedProps={lit}
        />
      </Svg>
    </Animated.View>
  );
}

type RingKind = 'rim' | 'crest' | 'lead' | 'trail';

/**
 * One ring, a round view scaled up from the impact: its line widens as it spreads, as the
 * mockup's (`width = radius × share`). `centred`: the line is centred on the radius (the rings on
 * the water); otherwise it starts at the radius and goes out (the rim and the swell of the opening).
 */
function Ring({
  frame,
  at,
  kind,
  color,
}: {
  frame: SharedValue<LaunchFrame>;
  at: RippleGeometry;
  kind: RingKind;
  color: string;
}) {
  const share = launchInk.ring[kind];
  const centred = kind === 'lead' || kind === 'trail';
  // The outer edge of the view is the outer edge of the line, at `outer × radius`.
  const outer = centred ? 1 + share / 2 : 1 + share;
  const border = (RING_BASE * share) / outer;
  const reach = at.reach;
  const style = useAnimatedStyle(() => {
    const f = frame.get();
    let radius = 0;
    let opacity = 0;
    if (kind === 'rim' || kind === 'crest') {
      radius = holeRadius(f.front, reach);
      const fading = kind === 'rim' ? 0.9 * Math.pow(1 - f.front, 1.5) : 0.6 * (1 - f.front);
      opacity = f.front > 0 ? fading * f.overlayOpacity : 0;
    } else if (kind === 'lead') {
      radius = lerp(4, reach * 0.62, spring(f.ringA));
      opacity = f.ringA > 0 && f.ringA < 1 ? 0.5 * (1 - f.ringA) : 0;
    } else {
      radius = lerp(6, reach * 0.86, spring(f.ringC));
      opacity = f.ringC > 0 && f.ringC < 1 ? 0.3 * Math.pow(1 - f.ringC, 1.4) : 0;
    }
    return {
      opacity,
      transform: [
        { translateX: at.x - RING_BASE },
        { translateY: at.y - RING_BASE },
        { scale: Math.max(0.001, (radius * outer) / RING_BASE) },
      ],
    };
  });
  return (
    <Animated.View
      style={[styles.ring, { borderWidth: border, borderColor: color }, style]}
      pointerEvents="none"
    />
  );
}

/** The light where the drop landed: it spreads and goes in half a second. */
function Bloom({
  frame,
  at,
  light,
}: {
  frame: SharedValue<LaunchFrame>;
  at: RippleGeometry;
  light: string;
}) {
  const id = `launch-bloom-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  const { from, to } = launchInk.bloom;
  const style = useAnimatedStyle(() => {
    const b = frame.get().bloom;
    const radius = lerp(from, to, easeOut(b));
    return {
      opacity: b > 0 && b < 1 ? 0.85 * (1 - b) : 0,
      transform: [{ translateX: at.x - to }, { translateY: at.y - to }, { scale: radius / to }],
    };
  });
  return (
    <Animated.View style={[styles.bloom, { width: 2 * to, height: 2 * to }, style]}>
      <Svg width={2 * to} height={2 * to}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset={0} stopColor={light} stopOpacity={0.9} />
            <Stop offset={0.45} stopColor={light} stopOpacity={0.28} />
            <Stop offset={1} stopColor={light} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={to} cy={to} r={to} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

/**
 * The threshold's water rising from the button (D113, mockup: `clip-path: circle()` from the
 * button): a disc of the water, as big as the farthest corner, scaled from nothing to whole,
 * transform only (animate skill › 4). Gone once it covers the screen, where the open water takes
 * over.
 */
export function RisingWater({
  frame,
  from,
  width,
  height,
  water,
}: {
  frame: SharedValue<LaunchFrame>;
  from: { readonly x: number; readonly y: number };
  width: number;
  height: number;
  water: string;
}) {
  const radius = Math.max(
    Math.hypot(from.x, from.y),
    Math.hypot(width - from.x, from.y),
    Math.hypot(from.x, height - from.y),
    Math.hypot(width - from.x, height - from.y),
  );
  const style = useAnimatedStyle(() => {
    const f = frame.get();
    return {
      opacity: f.rise < 1 ? 1 : 0,
      transform: [{ scale: Math.max(0.001, f.rise) }],
    };
  });
  return (
    <Animated.View
      style={[
        styles.rising,
        {
          left: from.x - radius,
          top: from.y - radius,
          width: 2 * radius,
          height: 2 * radius,
          borderRadius: radius,
          backgroundColor: water,
        },
        style,
      ]}
      pointerEvents="none"
      testID="launch-rising-water"
    />
  );
}

export interface LaunchRippleProps {
  frame: SharedValue<LaunchFrame>;
  at: RippleGeometry;
  water: string;
  pool: string;
  /** The light of the hour (`useHourLight`), and the swell of water lit by it. */
  light: string;
  crest: string;
}

/**
 * The water of the launch and the ripple that opens it onto the first screen (D76). The drop lands,
 * a short ring runs ahead on the water, the opening widens from where it landed with a bright rim
 * and a swell of water around it, a last ring follows over the first screen, and the last of the
 * water goes as the opening passes the corners. A spring without bounce (animate skill › 5).
 */
export function LaunchRipple({ frame, at, water, pool, light, crest }: LaunchRippleProps) {
  return (
    <>
      <OpenWater frame={frame} at={at} water={water} pool={pool} />
      <Ring frame={frame} at={at} kind="crest" color={crest} />
      <Ring frame={frame} at={at} kind="lead" color={light} />
      <Ring frame={frame} at={at} kind="rim" color={light} />
      <Ring frame={frame} at={at} kind="trail" color={launchInk.trailRing} />
      <Bloom frame={frame} at={at} light={light} />
    </>
  );
}

const styles = StyleSheet.create({
  ring: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 2 * RING_BASE,
    height: 2 * RING_BASE,
    borderRadius: RING_BASE,
  },
  bloom: { position: 'absolute', top: 0, left: 0 },
  rising: { position: 'absolute' },
});
