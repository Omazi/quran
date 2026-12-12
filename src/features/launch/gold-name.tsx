import { memo, useId } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type DerivedValue } from 'react-native-reanimated';
import Svg, { Defs, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

import { entranceLook } from '@/ui';

import { crossfade } from './crossfade';
import { colorWithOpacity } from './entrance-colors';
import type { Box } from './entrance-layout';
import type { EntranceFrame } from './entrance-timeline';
import { LAUNCH_MARK } from './mark-geometry';

/**
 * Where the light stands on each drawing of the gold: from before the word (all of it the darker
 * gold) to past it (all of it the lighter gold). The light is drawn by passing from one drawing
 * to the next, each laid once (their opacity alone changes): an SVG gradient's stops cannot be
 * moved on the UI thread on every platform, an opacity can.
 */
const SHEEN_STEPS = [-0.2, 0.15, 0.5, 0.85, 1.2] as const;

/** How much of each drawing shows when the light is at `sheen`: the two around it, crossfaded. */
export function sheenWeight(index: number, sheen: number): number {
  'worklet';
  return crossfade(SHEEN_STEPS, index, sheen, 'blend');
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

const { x: VX, y: VY, size: VS } = LAUNCH_MARK.viewBox;
const VIEW_BOX = `${VX} ${VY} ${VS} ${VS}`;
/** The wipe that writes the name starts this far (in the mark's units) past its right end. */
const WIPE_LEAD = 40;

/** One drawing of the word, the two upper dots and the leaf, with the light at `at`. */
const GoldDrawing = memo(function GoldDrawing({ at, side }: { at: number; side: number }) {
  const id = `gold${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const { gold } = entranceLook;
  const [first, last] = gold.stops;
  return (
    <Svg width={side} height={side} viewBox={VIEW_BOX}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset={first.at} stopColor={first.color} />
          <Stop offset={clamp01(at - gold.sheenHalfWidth)} stopColor={gold.lead} />
          <Stop offset={clamp01(at)} stopColor={gold.sheen} />
          <Stop offset={clamp01(at + gold.sheenHalfWidth)} stopColor={gold.trail} />
          <Stop offset={last.at} stopColor={last.color} />
        </LinearGradient>
      </Defs>
      <G
        fill={`url(#${id})`}
        stroke={gold.edge}
        strokeOpacity={gold.edgeOpacity}
        strokeWidth={gold.edgeWidth}
      >
        <Path d={LAUNCH_MARK.word} />
        {LAUNCH_MARK.drops.slice(0, 2).map((d) => (
          <Path key={d.slice(0, 24)} d={d} />
        ))}
        <Path d={LAUNCH_MARK.leaf} fillRule="evenodd" />
      </G>
    </Svg>
  );
});

/** The jim's dot, a drop of water inside the gold until it lets go. */
const JimDrop = memo(function JimDrop({ side }: { side: number }) {
  const id = `jim${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const { jim } = entranceLook;
  return (
    <Svg width={side} height={side} viewBox={VIEW_BOX}>
      <Defs>
        <RadialGradient id={id} cx={jim.centre.cx} cy={jim.centre.cy} r={jim.centre.r}>
          {jim.stops.map((stop) => (
            <Stop key={stop.at} offset={stop.at} stopColor={stop.color} />
          ))}
        </RadialGradient>
      </Defs>
      <Path d={LAUNCH_MARK.drops[2]} fill={`url(#${id})`} />
    </Svg>
  );
});

function SheenLayer({
  frame,
  index,
  at,
  side,
}: {
  frame: DerivedValue<EntranceFrame>;
  index: number;
  at: number;
  side: number;
}) {
  const style = useAnimatedStyle(() => ({ opacity: sheenWeight(index, frame.get().nameSheen) }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <GoldDrawing at={at} side={side} />
    </Animated.View>
  );
}

/**
 * « جنتك » in gold leaf in the cloud (D149): the outline of the app's icon (`LAUNCH_MARK`, never a
 * text), written right to left by a wipe, a light passing over the gold, its jim's dot a drop of
 * water. It grows a little as it fades: the camera passes through it. Decorative and silent.
 */
export function GoldName({
  frame,
  box,
  isNight,
}: {
  frame: DerivedValue<EntranceFrame>;
  box: Box;
  isNight: boolean;
}) {
  const side = box.width;
  const shadow = isNight ? entranceLook.nameShadow.night : entranceLook.nameShadow.day;
  const whole = useAnimatedStyle(() => {
    const f = frame.get();
    return { opacity: f.nameOpacity, transform: [{ scale: f.nameGrow }] };
  });
  // The wipe: a window that opens from the right, its content held still.
  const wipeLeft = (reveal: number) => {
    'worklet';
    return Math.max(0, ((VS * (1 - reveal) - WIPE_LEAD) / VS) * side);
  };
  const window = useAnimatedStyle(() => ({
    transform: [{ translateX: wipeLeft(frame.get().nameReveal) }],
  }));
  const held = useAnimatedStyle(() => ({
    transform: [{ translateX: -wipeLeft(frame.get().nameReveal) }],
  }));
  const jim = useAnimatedStyle(() => ({ opacity: frame.get().jimOpacity }));
  const shadowStyle =
    Platform.OS === 'web'
      ? {
          filter: `drop-shadow(0 ${entranceLook.nameShadow.offsetY}px ${entranceLook.nameShadow.blur}px ${colorWithOpacity(shadow.color, shadow.opacity)})`,
        }
      : {
          shadowColor: shadow.color,
          shadowOpacity: shadow.opacity,
          shadowRadius: entranceLook.nameShadow.blur,
          shadowOffset: { width: 0, height: entranceLook.nameShadow.offsetY },
        };
  return (
    <Animated.View
      style={[styles.box, { left: box.x, top: box.y, width: side, height: side }, whole]}
      testID="launch-name"
    >
      <View style={[StyleSheet.absoluteFill, shadowStyle]}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.window, window]}>
          <Animated.View style={[StyleSheet.absoluteFill, held]}>
            {SHEEN_STEPS.map((at, index) => (
              <SheenLayer key={index} frame={frame} index={index} at={at} side={side} />
            ))}
          </Animated.View>
        </Animated.View>
      </View>
      <Animated.View style={[StyleSheet.absoluteFill, jim]}>
        <JimDrop side={side} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: { position: 'absolute' },
  window: { overflow: 'hidden' },
});
