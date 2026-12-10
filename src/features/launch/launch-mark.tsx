import { useId, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';

import { launchPage } from '@/ui';

import { DOT_CENTRES, JEEM_DOT, NIB_STEPS, PEN, PEN_LENGTHS, PEN_POINTS } from './launch-ink';
import { lerp, type GestureTimeline, type LaunchFrame } from './launch-timeline';
import { LAUNCH_MARK } from './mark-geometry';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const { viewBox } = LAUNCH_MARK;
const VIEW_BOX = `${viewBox.x} ${viewBox.y} ${viewBox.size} ${viewBox.size}`;

/** Where the parts of the mark grow from, in points of a box of `side` points. */
interface MarkPoints {
  readonly side: number;
  readonly dotOrigins: readonly [number, number, number][];
  readonly leafOrigin: [number, number, number];
  /** The pen's points, for the light at the nib. */
  readonly nibPoints: readonly (readonly number[])[];
}

/** The points of the mark in a box of `side` points (computed once per size). */
function markPoints(side: number): MarkPoints {
  const scale = side / viewBox.size;
  const inBox = (x: number, y: number): [number, number] => [
    (x - viewBox.x) * scale,
    (y - viewBox.y) * scale,
  ];
  return {
    side,
    dotOrigins: DOT_CENTRES.map(({ x, y }) => [...inBox(x, y), 0] as [number, number, number]),
    leafOrigin: [...inBox(LAUNCH_MARK.leafBase.x, LAUNCH_MARK.leafBase.y), 0],
    nibPoints: PEN_POINTS.map((points) =>
      points.map((value, index) =>
        index % 2 === 0 ? (value - viewBox.x) * scale : (value - viewBox.y) * scale,
      ),
    ),
  };
}

function useMarkPoints(side: number): MarkPoints {
  return useMemo(() => markPoints(side), [side]);
}
/** Each dash a hair longer than its stroke, so that a written stroke is whole. */
const DASHES = PEN_LENGTHS.map((length) => length + 1);

/** A share as an SVG percentage. */
function percent(share: number): string {
  return `${share * 100}%`;
}

/** A clean id for an SVG definition. */
function useSvgId(prefix: string): string {
  return `${prefix}-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
}

/** One layer of the mark: the whole box, one outline. */
function Layer({
  d,
  color,
  side,
  evenOdd = false,
}: {
  d: string;
  color: string;
  side: number;
  evenOdd?: boolean;
}) {
  return (
    <Svg width={side} height={side} viewBox={VIEW_BOX}>
      <Path d={d} fill={color} fillRule={evenOdd ? 'evenodd' : 'nonzero'} />
    </Svg>
  );
}

/** One stroke of the pen: a wide line along its centre, drawn as far as the pen has come. */
function InkStroke({
  index,
  frame,
  color,
}: {
  index: number;
  frame: SharedValue<LaunchFrame>;
  color: string;
}) {
  const dash = DASHES[index] ?? 0;
  const stroke = PEN[index]!;
  const animatedProps = useAnimatedProps(() => {
    const written = frame.get().strokes[index] ?? 0;
    // Hidden before the pen arrives: a round cap would otherwise show a dot at its start.
    return { strokeDashoffset: dash * (1 - written), strokeOpacity: written > 0 ? 1 : 0 };
  });
  return (
    <AnimatedPath
      d={stroke.d}
      fill="none"
      stroke={color}
      strokeWidth={stroke.width}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={[dash, dash + 10]}
      animatedProps={animatedProps}
    />
  );
}

/**
 * The name, written: the icon's outline (`LAUNCH_MARK.word`) is the clip, the pen's wide strokes
 * are the ink inside it. Nothing is redrawn: the strokes only decide when each part shows.
 */
function WrittenWord({
  frame,
  color,
  isStill,
  side,
}: {
  frame: SharedValue<LaunchFrame>;
  color: string;
  isStill: boolean;
  side: number;
}) {
  const clip = useSvgId('launch-word');
  if (isStill) return <Layer d={LAUNCH_MARK.word} color={color} side={side} />;
  return (
    <Svg width={side} height={side} viewBox={VIEW_BOX}>
      <Defs>
        <ClipPath id={clip}>
          <Path d={LAUNCH_MARK.word} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${clip})`}>
        {PEN.map((stroke, index) => (
          <InkStroke key={stroke.id} index={index} frame={frame} color={color} />
        ))}
      </G>
    </Svg>
  );
}

function Dot({
  index,
  frame,
  color,
  scaleFrom,
  points,
}: {
  index: number;
  frame: SharedValue<LaunchFrame>;
  color: string;
  scaleFrom: number;
  points: MarkPoints;
}) {
  const origin = points.dotOrigins[index]!;
  const style = useAnimatedStyle(() => {
    const set = frame.get().dots[index] ?? 0;
    return {
      opacity: Math.min(1, set * 3),
      transformOrigin: origin,
      transform: [{ scale: lerp(scaleFrom, 1, set) }],
    };
  });
  return (
    <Animated.View style={[styles.layer, boxOf(points.side), style]}>
      <Layer d={LAUNCH_MARK.drops[index]!} color={color} side={points.side} />
    </Animated.View>
  );
}

function Leaf({
  frame,
  timeline,
  color,
  points,
}: {
  frame: SharedValue<LaunchFrame>;
  timeline: Pick<GestureTimeline, 'leafFrom' | 'leafFoldedBy'>;
  color: string;
  points: MarkPoints;
}) {
  const leafOrigin = points.leafOrigin;
  const from = timeline.leafFrom;
  const folded = timeline.leafFoldedBy;
  const style = useAnimatedStyle(() => {
    const open = frame.get().leaf;
    return {
      opacity: Math.min(1, open * 3),
      transformOrigin: leafOrigin,
      transform: [{ rotate: `${(1 - open) * folded}deg` }, { scale: lerp(from, 1, open) }],
    };
  });
  return (
    <Animated.View style={[styles.layer, boxOf(points.side), style]}>
      <Layer d={LAUNCH_MARK.leaf} color={color} side={points.side} evenOdd />
    </Animated.View>
  );
}

/** The light at the tip of the pen, on the stroke being written; gone when the pen lifts. */
function Nib({
  frame,
  light,
  points,
}: {
  frame: SharedValue<LaunchFrame>;
  light: string;
  points: MarkPoints;
}) {
  const id = useSvgId('launch-nib');
  const r = launchPage.nibRadius;
  const nibPoints = points.nibPoints;
  const style = useAnimatedStyle(() => {
    const { nibStroke, nibAlong } = frame.get();
    if (nibStroke < 0) return { opacity: 0, transform: [{ translateX: 0 }, { translateY: 0 }] };
    const along = nibPoints[nibStroke] ?? [];
    const at = nibAlong * NIB_STEPS;
    const k = Math.min(NIB_STEPS - 1, Math.floor(at));
    const u = at - k;
    const x = lerp(along[2 * k] ?? 0, along[2 * k + 2] ?? 0, u);
    const y = lerp(along[2 * k + 1] ?? 0, along[2 * k + 3] ?? 0, u);
    return { opacity: 1, transform: [{ translateX: x - r }, { translateY: y - r }] };
  });
  return (
    <Animated.View style={[styles.nib, { width: 2 * r, height: 2 * r }, style]}>
      <Svg width={2 * r} height={2 * r}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset={0} stopColor={launchPage.nibCore} stopOpacity={0.95} />
            <Stop offset={0.35} stopColor={light} stopOpacity={0.7} />
            <Stop offset={1} stopColor={light} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={r} cy={r} r={r} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

export interface LaunchMarkProps {
  frame: SharedValue<LaunchFrame>;
  timeline: GestureTimeline;
  /** The side of the box the name is drawn in, in points (`pageLayout().name.side`). */
  side: number;
  /** The ink of the name, its leaf, its dots, and the light at the nib. */
  ink: string;
  leaf: string;
  dots: string;
  light: string;
  /** Reduce Motion, or the page already drawn: the finished name, no pen. */
  isStill: boolean;
}

/**
 * The calligraphic name of the icon, جنتك, written on the page (D76's pen, D140's ink): the strokes
 * in the order of the hand with a light at the nib, the dots of the ta and the nun set after, the
 * leaf opening at the tip of the kaf. A drawing, never text (D136: the outline is the icon's, so
 * nothing of Arabic shaping can change it). The dot of the jim is the drop (`LaunchDrop`). Each
 * part moves with transform and opacity only (animate skill › 4), except the ink itself, which the
 * pen uncovers.
 */
export function LaunchMark({
  frame,
  timeline,
  side,
  ink,
  leaf,
  dots,
  light,
  isStill,
}: LaunchMarkProps) {
  const points = useMarkPoints(side);
  const style = useAnimatedStyle(() => {
    const { markOpacity, markScale } = frame.get();
    return { opacity: markOpacity, transform: [{ scale: markScale }] };
  });
  return (
    <Animated.View testID="launch-mark" style={[boxOf(side), style]} pointerEvents="none">
      <View style={[styles.layer, boxOf(side)]}>
        <WrittenWord frame={frame} color={ink} isStill={isStill} side={side} />
      </View>
      {LAUNCH_MARK.drops.map((d, index) =>
        index === JEEM_DOT ? null : (
          <Dot
            key={d.slice(0, 24)}
            index={index}
            frame={frame}
            color={dots}
            scaleFrom={timeline.dotScaleFrom}
            points={points}
          />
        ),
      )}
      <Leaf frame={frame} timeline={timeline} color={leaf} points={points} />
      {isStill ? null : <Nib frame={frame} light={light} points={points} />}
    </Animated.View>
  );
}

/**
 * The dot of the jim, a drop of water (owner, 30 November 2026: water, not gold): set like the
 * other dots, it grows heavy, lets go and falls under gravity, stretching with its speed. `scale`:
 * the page's (the fall is in the mockup's points).
 */
export function LaunchDrop({
  frame,
  timeline,
  side,
  scale,
}: {
  frame: SharedValue<LaunchFrame>;
  timeline: GestureTimeline;
  side: number;
  scale: number;
}) {
  const id = useSvgId('launch-water');
  const origin = useMarkPoints(side).dotOrigins[JEEM_DOT]!;
  const scaleFrom = timeline.dotScaleFrom;
  const style = useAnimatedStyle(() => {
    const { dots, dropY, dropStretch, dropOpacity } = frame.get();
    const s = lerp(scaleFrom, 1, dots[JEEM_DOT] ?? 0);
    return {
      opacity: dropOpacity,
      transformOrigin: origin,
      transform: [
        { translateY: dropY * scale },
        { scaleX: s * (1 - dropStretch * 0.35) },
        { scaleY: s * (1 + dropStretch) },
      ],
    };
  });
  const { centre, stops } = launchPage.waterDrop;
  return (
    <Animated.View testID="launch-drop" style={[boxOf(side), style]} pointerEvents="none">
      <Svg width={side} height={side} viewBox={VIEW_BOX}>
        <Defs>
          <RadialGradient
            id={id}
            cx={percent(centre.cx)}
            cy={percent(centre.cy)}
            r={percent(centre.r)}
          >
            {stops.map((stop) => (
              <Stop key={stop.at} offset={stop.at} stopColor={stop.color} />
            ))}
          </RadialGradient>
        </Defs>
        <Path d={LAUNCH_MARK.drops[JEEM_DOT]!} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

/** The square box of the mark: a width and a height, never an aspect ratio as well (D136). */
function boxOf(side: number): { width: number; height: number } {
  return { width: side, height: side };
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, left: 0 },
  nib: { position: 'absolute', top: 0, left: 0 },
});
