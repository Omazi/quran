import { Image } from 'expo-image';
import { memo, useId, useMemo } from 'react';
import { StyleSheet, View, useColorScheme } from 'react-native';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, Ellipse, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { GARDEN_PICTURE_PIXELS, baseAsset } from '@/features/garden';
import {
  Icon,
  SkyGradient,
  firstDropShapes as F,
  firstNight,
  getWritingDirection,
  launchColors,
  storySkies,
  useColorValues,
  type IconSymbol,
} from '@/ui';

import { BASMALA_INK, type InkBox, type InkSign } from '../basmala-ink';
import { EARTH_TOP, FOUNTAIN, STORY_MOTION } from '../config';
import {
  FIRST_DROP,
  bloomAt,
  dropLook,
  inkWholeAt,
  mirageLook,
  nibAt,
  nightAt,
  nightLayers,
  penAt,
  planLineDrawn,
  planLook,
  ringLook,
  signFadeAt,
  signLook,
  sproutLook,
  type InkSignKind,
} from '../first-drop';
import type { FirstDropLayout, StageLayout } from '../stage-layout';
import { parallaxShift } from '../story-clock';
import { smooth } from '../story-math';
import type { FirstDrop } from '../use-first-drop';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const DROP_SYMBOL: IconSymbol = { ios: 'drop.fill', android: 'water_drop' };
/** The complete garden the mirage shows: the picture the third page already ships. */
const MIRAGE_PICTURE = 'h60-f0';

/**
 * The pictures the first drop adds to the stage while it plays: one, the complete garden of the
 * mirage (1170 × 816, about 3.8 MB decoded), let go when the moment is over (D57).
 */
export function firstDropPictures(): number[] {
  const asset = baseAsset(MIRAGE_PICTURE);
  return asset === undefined ? [] : [asset];
}

/** Whether the moment's own pieces (the night, the drop, the ring, the mirage) are mounted. */
export function holdsFirstDropPieces(drop: Pick<FirstDrop, 'plays' | 'phase'>): boolean {
  return drop.plays && drop.phase !== 'done';
}

/** A soft round light of one colour, fading from its centre to nothing. */
function SoftLight({ color, width, height }: { color: string; width: number; height: number }) {
  const id = `light-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={0.95} />
          <Stop offset="0.42" stopColor={color} stopOpacity={0.4} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={width / 2} cy={height / 2} rx={width / 2} ry={height / 2} fill={`url(#${id})`} />
    </Svg>
  );
}

/**
 * The night of the first page: the water of the launch, exactly (the launch's overlay leaves and
 * nothing changes behind it), with darker edges, laid over the sky of the dawn and taken away as
 * the dawn rises; and the warm light under the earth at the impact. Opacity only.
 */
export function FirstNight({ drop, layout }: { drop: FirstDrop; layout: StageLayout }) {
  const scheme = useColorScheme();
  const colors = useColorValues();
  const water = scheme === 'dark' ? launchColors.water.dark : launchColors.water.light;
  const id = `night-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  const { t, skip, plan } = drop;
  // The water of the launch leaves first, over a darker dawn that then gives way to the dawn of
  // the page: teal straight into rose would pass through grey.
  const night = useAnimatedStyle(() => ({
    opacity: nightLayers(nightAt(t.get(), plan, skip.get())).water,
  }));
  const preDawn = useAnimatedStyle(() => ({
    opacity: nightLayers(nightAt(t.get(), plan, skip.get())).preDawn,
  }));
  const bloom = useAnimatedStyle(() => ({ opacity: bloomAt(t.get(), plan, skip.get()) }));
  const bloomWidth = layout.garden.width * F.bloomWidth;
  const bloomHeight = layout.garden.height * F.bloomHeight;
  const kx = layout.garden.width / GARDEN_PICTURE_PIXELS.width;
  const ky = layout.garden.height / GARDEN_PICTURE_PIXELS.height;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="first-drop-night">
      <Animated.View style={[StyleSheet.absoluteFill, preDawn]}>
        <SkyGradient {...storySkies.dawn.dark} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: water }, night]}>
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <RadialGradient id={id} cx="50%" cy="44%" rx="78%" ry="62%">
              {firstNight.stops.map((stop) => (
                <Stop
                  key={stop.at}
                  offset={stop.at}
                  stopColor={firstNight.edge}
                  stopOpacity={stop.alpha}
                />
              ))}
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
      </Animated.View>
      <Animated.View
        style={[
          styles.piece,
          {
            left: layout.garden.left + FOUNTAIN.cx * kx - bloomWidth / 2,
            top: layout.garden.top + FOUNTAIN.cy * ky - bloomHeight / 2,
          },
          bloom,
        ]}
      >
        <SoftLight color={colors.dawnLight} width={bloomWidth} height={bloomHeight} />
      </Animated.View>
    </View>
  );
}

/** A point of air around the ink, in units of the font: antialiasing never touches the box. */
const INK_AIR = 40;
/** Room on each side of the line for the pen's soft edge. */
const INK_SIDE = FIRST_DROP.penSoft * 2;
/** The three steps of the soft edge of the ink at the pen: how far ahead of the pen, how opaque. */
const INK_EDGE = [
  { ahead: FIRST_DROP.penSoft, opacity: 1 },
  { ahead: FIRST_DROP.penSoft / 2, opacity: 0.55 },
  { ahead: 0, opacity: 0.3 },
] as const;

const LINE_BOX = {
  x: BASMALA_INK.ink[0] - INK_SIDE,
  y: BASMALA_INK.ink[1] - INK_AIR,
  width: BASMALA_INK.ink[2] - BASMALA_INK.ink[0] + 2 * INK_SIDE,
  height: BASMALA_INK.ink[3] - BASMALA_INK.ink[1] + 2 * INK_AIR,
};

/** The skeleton of the four words, drawn once: a still picture the layers below only move. */
const Rasm = memo(function Rasm({ scale, color }: { scale: number; color: string }) {
  return (
    <Svg
      width={LINE_BOX.width * scale}
      height={LINE_BOX.height * scale}
      viewBox={`${LINE_BOX.x} ${LINE_BOX.y} ${LINE_BOX.width} ${LINE_BOX.height}`}
    >
      {BASMALA_INK.words.map((word, index) => (
        <Path key={index} d={word.rasm} fill={color} />
      ))}
    </Svg>
  );
});

/**
 * The basmala written in gold ink above the earth (first-drop.ts). It is drawn from the outlines
 * of the Quran font (basmala-ink.ts), laid out on its own ink: its box holds every stroke and
 * every sign with air around, so nothing is ever cut (the defect of the text line it replaces on
 * this page: owner's iPhone, 28 November 2026).
 *
 * The strokes: the skeleton is a still drawing seen through a window that opens from the right
 * as the pen goes, three times, each a little ahead of the other and fainter, which gives the ink
 * a soft edge. The window and the drawing in it move by opposite translations: transforms only,
 * nothing is redrawn while it writes. Then each dot, each vowel sign and the ornament is its own
 * small drawing, set by opacity and transform. With Reduce Motion everything fades in together.
 *
 * It carries the verse for screen readers, in Arabic. It leaves with its page, under the finger.
 */
export function InkLine({
  drop,
  place,
  layout,
  pager,
  reducedMotion,
}: {
  drop: FirstDrop;
  place: FirstDropLayout;
  layout: StageLayout;
  pager: SharedValue<number>;
  reducedMotion: boolean;
}) {
  const colors = useColorValues();
  const isRightToLeft = getWritingDirection() === 'rtl';
  const scale = place.size / BASMALA_INK.unitsPerEm;
  const width = LINE_BOX.width * scale;
  const height = LINE_BOX.height * scale;
  const { t, skip, plan } = drop;
  const whole = useAnimatedStyle(() => {
    // It belongs to the first page: gone a little before the next page is there.
    const away = Math.abs(pager.get());
    return {
      opacity: 1 - smooth(away * STORY_MOTION.presenceRate),
      transform: [
        {
          translateX: parallaxShift(
            pager.get(),
            STORY_MOTION.lineDepth,
            layout.width,
            isRightToLeft,
            reducedMotion,
          ),
        },
      ],
    };
  });
  const all = useAnimatedStyle(() => ({ opacity: inkWholeAt(t.get(), plan, skip.get()) }));
  const nib = useAnimatedStyle(() => ({
    opacity: nibAt(t.get(), plan, skip.get()),
    transform: [{ translateX: (penAt(t.get(), plan.ink) - LINE_BOX.x) * scale - F.nibGlow / 2 }],
  }));
  return (
    <Animated.View
      style={[
        styles.line,
        {
          left: place.left + LINE_BOX.x * scale,
          top: place.baseline + LINE_BOX.y * scale,
          width,
          height,
        },
        whole,
      ]}
      pointerEvents="none"
      accessible
      accessibilityRole="text"
      accessibilityLabel={BASMALA_INK.text}
      accessibilityLanguage="ar"
      testID="first-drop-ink"
    >
      {reducedMotion
        ? null
        : INK_EDGE.map((edge) => (
            <InkWindow
              key={edge.ahead}
              drop={drop}
              ahead={edge.ahead}
              opacity={edge.opacity}
              scale={scale}
              width={width}
              height={height}
              color={colors.goldInk}
            />
          ))}
      <Animated.View style={[StyleSheet.absoluteFill, all]} testID="first-drop-ink-whole">
        <Rasm scale={scale} color={colors.goldInk} />
      </Animated.View>
      {reducedMotion ? null : (
        <Animated.View
          style={[styles.piece, { top: -LINE_BOX.y * scale - F.nibGlow * 0.72 }, nib]}
          testID="first-drop-nib"
        >
          <SoftLight color={colors.dawnLight} width={F.nibGlow} height={F.nibGlow} />
        </Animated.View>
      )}
      {BASMALA_INK.dots.map((dot, index) => (
        <Sign
          key={`dot-${index}`}
          sign={dot}
          kind="dot"
          start={plan.ink.dots[index] ?? 0}
          drop={drop}
          scale={scale}
          color={colors.goldInk}
        />
      ))}
      {BASMALA_INK.marks.map((mark, index) => (
        <Sign
          key={`mark-${index}`}
          sign={mark}
          kind="mark"
          start={plan.ink.marks[index] ?? 0}
          drop={drop}
          scale={scale}
          color={colors.goldInk}
        />
      ))}
      <Sign
        sign={BASMALA_INK.ayah}
        kind="ayah"
        start={plan.ink.ayah}
        drop={drop}
        scale={scale}
        color={colors.goldInk}
      />
    </Animated.View>
  );
}

/** One window on the skeleton: everything right of the pen (and `ahead` of it) shows through. */
function InkWindow({
  drop,
  ahead,
  opacity,
  scale,
  width,
  height,
  color,
}: {
  drop: FirstDrop;
  ahead: number;
  opacity: number;
  scale: number;
  width: number;
  height: number;
  color: string;
}) {
  const { t, plan } = drop;
  // The clock is read in each style itself: a style follows the shared values it reads directly.
  const edgeAt = (ms: number) => {
    'worklet';
    const edge = (penAt(ms, plan.ink) + ahead - LINE_BOX.x) * scale;
    return Math.max(0, Math.min(width, edge));
  };
  const frame = useAnimatedStyle(() => ({ transform: [{ translateX: edgeAt(t.get()) }] }));
  const drawing = useAnimatedStyle(() => ({ transform: [{ translateX: -edgeAt(t.get()) }] }));
  return (
    <Animated.View style={[styles.window, { width, height, opacity }, frame]}>
      <Animated.View style={drawing}>
        <Rasm scale={scale} color={color} />
      </Animated.View>
    </Animated.View>
  );
}

/** A dot, a vowel sign or the ornament: its own drawing in its own box, with air around. */
function Sign({
  sign,
  kind,
  start,
  drop,
  scale,
  color,
}: {
  sign: Pick<InkSign, 'd' | 'box'>;
  kind: InkSignKind;
  start: number;
  drop: FirstDrop;
  scale: number;
  color: string;
}) {
  const { t, skip, plan } = drop;
  const box = airedBox(sign.box);
  const style = useAnimatedStyle(() => {
    if (plan.reduced) return { opacity: signFadeAt(t.get(), plan, skip.get()) };
    const look = signLook(t.get(), start, kind, skip.get());
    return {
      opacity: look.opacity,
      transform: [
        { translateY: -look.rise * scale },
        { scale: look.scale },
        { rotate: `${look.turn}deg` },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        styles.piece,
        { left: (box.x - LINE_BOX.x) * scale, top: (box.y - LINE_BOX.y) * scale },
        style,
      ]}
      testID={`first-drop-ink-${kind}`}
    >
      <Svg
        width={box.width * scale}
        height={box.height * scale}
        viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
      >
        <Path d={sign.d} fill={color} />
      </Svg>
    </Animated.View>
  );
}

function airedBox(box: InkBox) {
  return {
    x: box[0] - INK_AIR,
    y: box[1] - INK_AIR,
    width: box[2] - box[0] + 2 * INK_AIR,
    height: box[3] - box[1] + 2 * INK_AIR,
  };
}

/**
 * The drop: the system's water symbol, as in the reader (sf-symbols skill: one icon system), in
 * the light of water, with its glow. It forms under the line, holds, and falls slowly to the
 * middle of the earth: transforms only. Never mounted with Reduce Motion.
 */
export function FirstDropFall({ drop, place }: { drop: FirstDrop; place: FirstDropLayout }) {
  const colors = useColorValues();
  const { t, skip, plan } = drop;
  const style = useAnimatedStyle(() => {
    const look = dropLook(t.get(), plan, skip.get());
    return {
      opacity: look.opacity,
      transform: [{ translateY: look.y }, { scaleX: look.scaleX }, { scaleY: look.scaleY }],
    };
  });
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="first-drop-fall">
      <Animated.View
        style={[
          styles.drop,
          { left: place.dropX - F.dropGlow / 2, top: place.dropY - F.dropGlow / 2 },
          style,
        ]}
      >
        <View style={StyleSheet.absoluteFill}>
          <SoftLight color={colors.waterHighlight} width={F.dropGlow} height={F.dropGlow} />
        </View>
        <Icon symbol={DROP_SYMBOL} textStyle="title3" tint={colors.waterHighlight} />
      </Animated.View>
    </View>
  );
}

/** A point of the earth's top in the garden's box, from the garden's own measures (x, z). */
function planPoint(
  x: number,
  z: number,
  box: { width: number; height: number },
): readonly [number, number] {
  const kx = box.width / GARDEN_PICTURE_PIXELS.width;
  const ky = box.height / GARDEN_PICTURE_PIXELS.height;
  const u = (x + F.earthHalf) / (2 * F.earthHalf);
  const v = (z + F.earthHalf) / (2 * F.earthHalf);
  const { top, right, left } = EARTH_TOP;
  return [
    (top[0] + u * (right[0] - top[0]) + v * (left[0] - top[0])) * kx,
    (top[1] + u * (right[1] - top[1]) + v * (left[1] - top[1])) * ky,
  ];
}

interface PlanLine {
  readonly d: string;
  readonly length: number;
}

/**
 * The plan of a garden in four parts, in the garden's box: four beds with round corners and the
 * basin's two circles (the maquette's `planShapes`), each a closed line with its length.
 */
export function gardenPlanLines(box: { width: number; height: number }): PlanLine[] {
  const shapes: (readonly [number, number])[][] = [];
  const corner = (cx: number, cz: number, from: number) =>
    Array.from({ length: 6 }, (_, k): [number, number] => {
      const angle = from + (k / 5) * (Math.PI / 2);
      return [cx + Math.cos(angle) * F.bedCorner, cz + Math.sin(angle) * F.bedCorner];
    });
  const near = F.bedFrom + F.bedCorner;
  const far = F.bedTo - F.bedCorner;
  for (const [sx, sz] of [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ] as const) {
    shapes.push(
      [
        ...corner(far, far, 0),
        ...corner(near, far, Math.PI / 2),
        ...corner(near, near, Math.PI),
        ...corner(far, near, 1.5 * Math.PI),
      ].map(([x, z]) => [x * sx, z * sz] as const),
    );
  }
  const circle = (radius: number, count: number) =>
    Array.from({ length: count }, (_, k) => {
      const angle = (k / count) * 2 * Math.PI;
      return [Math.cos(angle) * radius, Math.sin(angle) * radius] as const;
    });
  shapes.push(circle(F.basinOuter, 40), circle(F.basinInner, 24));
  return shapes.map((shape) => {
    const points = shape.map(([x, z]) => planPoint(x, z, box));
    let length = 0;
    points.forEach((point, k) => {
      const next = points[(k + 1) % points.length] ?? point;
      length += Math.hypot(next[0] - point[0], next[1] - point[1]);
    });
    const d = `${points
      .map(([x, y], k) => `${k === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`)
      .join('')}Z`;
    return { d, length };
  });
}

/**
 * What the first page keeps on its bare earth: the plan of the garden traced in gold, and a
 * sprout where the first drop fell. Drawn in the garden's own box, so they move and turn with it.
 * They fade as the garden starts to grow (the scene, on its clock), and are back with the bare
 * earth.
 */
export function EarthPlan({
  drop,
  box,
  scene,
}: {
  drop: FirstDrop;
  box: { width: number; height: number };
  /** What the garden shows, in pages of the story. */
  scene: SharedValue<number>;
}) {
  const colors = useColorValues();
  const lines = useMemo(() => gardenPlanLines(box), [box]);
  const { t, skip, plan } = drop;
  const kx = box.width / GARDEN_PICTURE_PIXELS.width;
  const ky = box.height / GARDEN_PICTURE_PIXELS.height;
  const whole = useAnimatedStyle(() => ({
    // Gone by the time the first things grow (a third of the way to hizb 8).
    opacity: planLook(t.get(), plan, skip.get()).opacity * (1 - smooth(scene.get() * 3)),
  }));
  const sprout = useAnimatedStyle(() => {
    const look = sproutLook(t.get(), plan, skip.get());
    return {
      opacity: look.opacity * (1 - smooth(scene.get() * 3)),
      transform: [{ scale: look.scale }],
    };
  });
  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, whole]} testID="first-drop-plan">
        <Svg width={box.width} height={box.height}>
          {lines.map((line, index) => (
            <PlanStroke key={index} line={line} index={index} drop={drop} color={colors.planGold} />
          ))}
        </Svg>
      </Animated.View>
      <Animated.View
        style={[
          styles.sprout,
          { left: FOUNTAIN.cx * kx - F.sproutGlowWidth / 2, top: FOUNTAIN.cy * ky - F.sprout },
          sprout,
        ]}
        testID="first-drop-sprout"
      >
        <View style={styles.sproutGlow}>
          <SoftLight
            color={colors.dawnLight}
            width={F.sproutGlowWidth}
            height={F.sproutGlowHeight}
          />
        </View>
        <Svg width={F.sprout} height={F.sprout} viewBox="0 0 34 34">
          <Path
            d="M17 33 C17 26 17 22 17 17"
            stroke={colors.sproutStem}
            strokeWidth={2.2}
            strokeLinecap="round"
            fill="none"
          />
          <Path d="M17 19 C10 19 6 14 6 8 C13 8 17 12 17 19Z" fill={colors.sproutLeaf} />
          <Path d="M17 16 C17 9 21 5 28 4 C28 11 24 16 17 16Z" fill={colors.sproutLeafLight} />
        </Svg>
      </Animated.View>
    </>
  );
}

/** One line of the plan, traced along its length: a soft wide line under a fine one. */
function PlanStroke({
  line,
  index,
  drop,
  color,
}: {
  line: PlanLine;
  index: number;
  drop: FirstDrop;
  color: string;
}) {
  const { t, skip, plan } = drop;
  const traced = useAnimatedProps(() => ({
    strokeDashoffset:
      line.length * (1 - planLineDrawn(planLook(t.get(), plan, skip.get()).draw, index)),
  }));
  const dash = [line.length, line.length];
  return (
    <>
      <AnimatedPath
        d={line.d}
        fill="none"
        stroke={color}
        strokeOpacity={F.planGlowOpacity}
        strokeWidth={F.planGlowLine}
        strokeLinejoin="round"
        strokeDasharray={dash}
        animatedProps={traced}
      />
      <AnimatedPath
        d={line.d}
        fill="none"
        stroke={color}
        strokeWidth={F.planLine}
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeDasharray={dash}
        animatedProps={traced}
      />
    </>
  );
}

/**
 * The light of the impact, in the garden's box: the ring that crosses the ground, and in its wake
 * the mirage, the complete garden seen through an ellipse that grows from where the drop fell
 * (the revival's own way: a round view squashed and scaled, the picture in it scaled by the
 * inverse; transforms and opacity only). Mounted while the moment plays, never with Reduce Motion.
 */
export function ImpactLight({
  drop,
  box,
}: {
  drop: FirstDrop;
  box: { width: number; height: number };
}) {
  const colors = useColorValues();
  const id = `ring-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  const { t, skip, plan } = drop;
  const kx = box.width / GARDEN_PICTURE_PIXELS.width;
  const ky = box.height / GARDEN_PICTURE_PIXELS.height;
  const cx = FOUNTAIN.cx * kx;
  const cy = FOUNTAIN.cy * ky;
  // The ellipse of the ground around the fountain, at the ring's furthest.
  const full = FIRST_DROP.ringFrom + FIRST_DROP.ringReach;
  const rx = FOUNTAIN.rx * kx * full;
  const squash = (FOUNTAIN.ry * ky) / (FOUNTAIN.rx * kx);
  const picture = baseAsset(MIRAGE_PICTURE);
  const mask = useAnimatedStyle(() => {
    const look = mirageLook(t.get(), plan, skip.get());
    const scale = Math.max(0.02, look.scale / full);
    return { opacity: look.opacity, transform: [{ scaleX: scale }, { scaleY: scale * squash }] };
  });
  const inner = useAnimatedStyle(() => {
    const scale = Math.max(0.02, mirageLook(t.get(), plan, skip.get()).scale / full);
    return { transform: [{ scaleX: 1 / scale }, { scaleY: 1 / (scale * squash) }] };
  });
  const ring = useAnimatedStyle(() => {
    const look = ringLook(t.get(), plan, skip.get());
    const scale = look.scale / full;
    return { opacity: look.opacity, transform: [{ scaleX: scale }, { scaleY: scale * squash }] };
  });
  const round = { left: cx - rx, top: cy - rx, width: 2 * rx, height: 2 * rx };
  return (
    <>
      <Animated.View
        style={[styles.mirage, round, { borderRadius: rx }, mask]}
        testID="first-drop-mirage"
      >
        <Animated.View
          style={[
            styles.piece,
            {
              left: rx - cx,
              top: rx - cy,
              width: box.width,
              height: box.height,
              transformOrigin: [cx, cy, 0],
            },
            inner,
          ]}
        >
          {picture === undefined ? null : (
            <Image
              source={picture}
              style={StyleSheet.absoluteFill}
              contentFit="fill"
              accessible={false}
              cachePolicy="memory"
              transition={null}
            />
          )}
        </Animated.View>
        {/* The gold of the light the garden is seen in. */}
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: colors.planGold, opacity: F.mirageTint },
          ]}
        />
      </Animated.View>
      <Animated.View style={[styles.piece, round, ring]} testID="first-drop-ring">
        <Svg width={2 * rx} height={2 * rx}>
          <Defs>
            <RadialGradient id={id} cx="50%" cy="50%" r="50%">
              <Stop offset={1 - F.ringBand} stopColor={colors.dawnLight} stopOpacity={0} />
              <Stop offset={1 - F.ringBand * 0.4} stopColor={colors.dawnLight} stopOpacity={0.95} />
              <Stop offset={1 - F.ringBand * 0.2} stopColor={colors.planGold} stopOpacity={0.55} />
              <Stop offset="1" stopColor={colors.planGold} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx={rx} cy={rx} rx={rx} ry={rx} fill={`url(#${id})`} />
        </Svg>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute' },
  // The glyphs keep their places whatever the interface's direction: the line is laid left to right.
  line: { position: 'absolute', direction: 'ltr' },
  window: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  drop: {
    position: 'absolute',
    width: F.dropGlow,
    height: F.dropGlow,
    alignItems: 'center',
    justifyContent: 'center',
    transformOrigin: 'top',
  },
  mirage: { position: 'absolute', overflow: 'hidden' },
  sprout: { position: 'absolute', width: F.sproutGlowWidth, alignItems: 'center' },
  sproutGlow: { position: 'absolute', left: 0, top: F.sprout - F.sproutGlowHeight / 2 },
});
