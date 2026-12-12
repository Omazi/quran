import { memo, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useDerivedValue,
  type DerivedValue,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

import { entranceLook } from '@/ui';

import { ENTRANCE } from './config';
import { dropAt, type EntranceLayout } from './entrance-layout';
import type { EntranceFrame } from './entrance-timeline';

const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);
const AnimatedLine = Animated.createAnimatedComponent(Line);

function cleanId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9]/g, '');
}

function easeOut3(x: number): number {
  'worklet';
  return 1 - (1 - x) ** 3;
}

/**
 * The drop, drawn once at its largest (the mockup's `fxSVG` drop: a tear with its glow), in a box
 * of `side` points centred on it. It moves and shrinks by transforms only.
 */
export const DropPicture = memo(function DropPicture({ radius }: { radius: number }) {
  const ids = cleanId(useId());
  const { drop } = entranceLook;
  const r = radius;
  const side = r * drop.glowRadii * 2;
  const c = side / 2;
  const tear = `M ${c} ${c - r * 1.9} C ${c + r * 0.5} ${c - r * 0.9}, ${c + r} ${c - r * 0.2}, ${c + r} ${c + r * 0.25} A ${r} ${r} 0 1 1 ${c - r} ${c + r * 0.25} C ${c - r} ${c - r * 0.2}, ${c - r * 0.5} ${c - r * 0.9}, ${c} ${c - r * 1.9} Z`;
  return (
    <Svg width={side} height={side}>
      <Defs>
        <RadialGradient id={`dg${ids}`} cx={drop.centre.cx} cy={drop.centre.cy} r={drop.centre.r}>
          {drop.stops.map((stop) => (
            <Stop key={stop.at} offset={stop.at} stopColor={stop.color} />
          ))}
        </RadialGradient>
        <RadialGradient id={`dl${ids}`}>
          {drop.glow.map((stop) => (
            <Stop
              key={stop.at}
              offset={stop.at}
              stopColor={stop.color}
              stopOpacity={stop.opacity}
            />
          ))}
        </RadialGradient>
      </Defs>
      <Circle cx={c} cy={c} r={c} fill={`url(#dl${ids})`} />
      <Path d={tear} fill={`url(#dg${ids})`} />
    </Svg>
  );
});

/** The streak of light above the falling drop, at its longest; shortened by a transform. */
export const TrailPicture = memo(function TrailPicture({
  width,
  length,
}: {
  width: number;
  length: number;
}) {
  const id = `tr${cleanId(useId())}`;
  const { trail } = entranceLook.drop;
  return (
    <Svg width={width} height={length}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="1" x2="0" y2="0">
          <Stop offset={0} stopColor={trail.color} stopOpacity={trail.opacity} />
          <Stop offset={1} stopColor={trail.color} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={length} rx={width / 2} fill={`url(#${id})`} />
    </Svg>
  );
});

/** The jim's dot let go: it falls, the camera following it, into the basin (D149). */
export function FallingDrop({
  frame,
  layout,
}: {
  frame: DerivedValue<EntranceFrame>;
  layout: EntranceLayout;
}) {
  const { radius, trail, trailIn, trailOut } = ENTRANCE.drop;
  const big = radius[0] * layout.width;
  const small = radius[1] * layout.width;
  const box = big * entranceLook.drop.glowRadii * 2;
  const trailLength = trail * layout.width;
  const trailWidth = big * 0.7;
  const dropStyle = useAnimatedStyle(() => {
    const f = frame.get();
    const at = dropAt(layout, Math.max(0, f.fall), f.islandScale, f.descent);
    const scale = (big + (small - big) * Math.max(0, f.fall)) / big;
    return {
      opacity: f.dropOpacity,
      transform: [{ translateX: at.x - box / 2 }, { translateY: at.y - box / 2 }, { scale }],
    };
  });
  const trailStyle = useAnimatedStyle(() => {
    const f = frame.get();
    const fall = Math.max(0, f.fall);
    const at = dropAt(layout, fall, f.islandScale, f.descent);
    const shown =
      Math.min(1, fall / trailIn) *
      (1 - Math.max(0, Math.min(1, (fall - trailOut) / (1 - trailOut))));
    const share = Math.max(0.001, shown);
    return {
      opacity: f.dropOpacity * (shown > 0 ? 1 : 0),
      transform: [
        { translateX: at.x - trailWidth / 2 },
        { translateY: at.y - trailLength * share },
        { scaleY: share },
      ],
    };
  });
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="launch-drop">
      <Animated.View style={[styles.corner, { transformOrigin: 'top' }, trailStyle]}>
        <TrailPicture width={trailWidth} length={trailLength} />
      </Animated.View>
      <Animated.View style={[styles.corner, dropStyle]}>
        <DropPicture radius={big} />
      </Animated.View>
    </View>
  );
}

/**
 * The drop touches the basin: a flash, two rings that widen on the water seen from above, and the
 * light running out along the four canals (D149). Drawn where the garden rests: the island has
 * reached its size at rest when it happens.
 */
export function BasinSplash({
  frame,
  layout,
}: {
  frame: DerivedValue<EntranceFrame>;
  layout: EntranceLayout;
}) {
  const { canalLight } = entranceLook;
  const { basin, canals, width, height } = layout;
  const splash = useDerivedValue(() => frame.get().splash);
  const lightStyle = useAnimatedStyle(() => ({
    opacity: frame.get().canalOpacity * canalLight.opacity,
  }));
  const reachProps = (end: { x: number; y: number }) => {
    'worklet';
    return (reach: number) => {
      'worklet';
      return { x2: basin.x + (end.x - basin.x) * reach, y2: basin.y + (end.y - basin.y) * reach };
    };
  };
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="launch-splash">
      <Animated.View style={[StyleSheet.absoluteFill, lightStyle]}>
        <Svg width={width} height={height}>
          {canals.map((end, index) => (
            <CanalLight key={index} frame={frame} from={basin} reachTo={reachProps(end)} />
          ))}
        </Svg>
      </Animated.View>
      <SplashRings splash={splash} basin={basin} width={width} height={height} />
    </View>
  );
}

/**
 * The flash and the two rings of a drop that touches the water, seen from above (D149): `splash`
 * goes from 0 (the touch) to 1 (gone); below 0, nothing. Shared by the entrance and by the first
 * drop of the first day (D150), so that both drops are visibly the same.
 */
export function SplashRings({
  splash: progress,
  basin,
  width,
  height,
}: {
  splash: DerivedValue<number> | SharedValue<number>;
  basin: { readonly x: number; readonly y: number };
  width: number;
  height: number;
}) {
  const ids = cleanId(useId());
  const { splash } = entranceLook;
  const { ringDelays, ringFrom, ringReach, flatten, flashSize, flashGrowth } = ENTRANCE.splash;
  const flashRx = flashSize * width * flashGrowth[1];
  const flashStyle = useAnimatedStyle(() => {
    const v = progress.get();
    const k = flashGrowth[0] + (flashGrowth[1] - flashGrowth[0]) * Math.max(0, v);
    return {
      opacity: v < 0 ? 0 : (1 - v) * splash.flashOpacity,
      transform: [{ scale: k / flashGrowth[1] }],
    };
  });
  const ringProps = (delay: number) => {
    'worklet';
    return (v: number) => {
      'worklet';
      const w = Math.max(0, Math.min(1, (v - delay) / (1 - ringDelays[1])));
      const r = (ringFrom + ringReach * easeOut3(w)) * width;
      return {
        rx: r,
        ry: r * flatten,
        opacity: v < delay || w <= 0 ? 0 : (1 - w) * splash.ringOpacity,
      };
    };
  };
  const first = ringProps(ringDelays[0]);
  const second = ringProps(ringDelays[1]);
  const ring0 = useAnimatedProps(() => first(progress.get()));
  const ring1 = useAnimatedProps(() => second(progress.get()));
  return (
    <>
      <Animated.View
        style={[
          styles.corner,
          {
            left: basin.x - flashRx,
            top: basin.y - flashRx * flatten,
            width: flashRx * 2,
            height: flashRx * 2 * flatten,
          },
          flashStyle,
        ]}
      >
        <Svg width={flashRx * 2} height={flashRx * 2 * flatten}>
          <Defs>
            <RadialGradient id={`fl${ids}`}>
              {splash.flash.map((stop) => (
                <Stop
                  key={stop.at}
                  offset={stop.at}
                  stopColor={stop.color}
                  stopOpacity={stop.opacity}
                />
              ))}
            </RadialGradient>
          </Defs>
          <Ellipse
            cx={flashRx}
            cy={flashRx * flatten}
            rx={flashRx}
            ry={flashRx * flatten}
            fill={`url(#fl${ids})`}
          />
        </Svg>
      </Animated.View>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <G fill="none" stroke={splash.ring} strokeWidth={splash.ringWidth}>
          <AnimatedEllipse cx={basin.x} cy={basin.y} animatedProps={ring0} />
          <AnimatedEllipse cx={basin.x} cy={basin.y} animatedProps={ring1} />
        </G>
      </Svg>
    </>
  );
}

function CanalLight({
  frame,
  from,
  reachTo,
}: {
  frame: DerivedValue<EntranceFrame>;
  from: { x: number; y: number };
  reachTo: (reach: number) => { x2: number; y2: number };
}) {
  const { canalLight } = entranceLook;
  const props = useAnimatedProps(() => reachTo(frame.get().canalReach));
  return (
    <G stroke={canalLight.color} strokeLinecap="round">
      <AnimatedLine
        x1={from.x}
        y1={from.y}
        strokeWidth={canalLight.glowWidth}
        strokeOpacity={canalLight.glowOpacity}
        animatedProps={props}
      />
      <AnimatedLine
        x1={from.x}
        y1={from.y}
        strokeWidth={canalLight.coreWidth}
        strokeOpacity={canalLight.coreOpacity}
        animatedProps={props}
      />
    </G>
  );
}

const styles = StyleSheet.create({
  corner: { position: 'absolute', left: 0, top: 0 },
});
