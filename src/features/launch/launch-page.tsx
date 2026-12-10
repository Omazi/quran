import { memo, useId, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  type DerivedValue,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Pattern,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

import { launchPage } from '@/ui';

import { fibreTile, speckTile } from './launch-grain';
import type { LaunchFrame } from './launch-timeline';
import type { PageLayout, PageRect } from './page-geometry';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const M = launchPage.medallion;
const F = launchPage.frame;
const G_ = launchPage.grain;
const EDGE = launchPage.wetEdge;

type Scheme = 'light' | 'dark';

/** A clean id for an SVG definition: every SVG of the page has its own (one document on the web). */
function useSvgId(prefix: string): string {
  return `${prefix}-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
}

/** The grain's tiles, computed once for the whole run. */
let tiles: { fibres: ReturnType<typeof fibreTile>; specks: ReturnType<typeof speckTile> } | null =
  null;
function grainTiles() {
  tiles ??= { fibres: fibreTile(), specks: speckTile() };
  return tiles;
}

/** The screen, as a path, with the opening cut out of it (even-odd): the paper that remains. */
function paperPath(width: number, height: number, hole: string): string {
  'worklet';
  return `M0,0H${width}V${height}H0Z${hole}`;
}

/** The gold of the medallion: light to deep along the diagonal of each shape (the mockup's `gm`). */
function GoldGradient({ id, scheme }: { id: string; scheme: Scheme }) {
  return (
    <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      {launchPage.gold[scheme].map((color, index) => (
        <Stop key={color} offset={launchPage.goldStops[index]} stopColor={color} />
      ))}
    </LinearGradient>
  );
}

/**
 * The paper's light: lit at its heart, darker at its edges (the mockup's radial gradient, an
 * ellipse). A circle stretched by a transform rather than `rx`/`ry`, which only react-native-svg
 * reads: the same ellipse on the phone and in the web export.
 */
function PaperGradient({ id, scheme, layout }: { id: string; scheme: Scheme; layout: PageLayout }) {
  const shape = launchPage.paperLight;
  const cx = layout.width * shape.cx;
  const cy = layout.height * shape.cy;
  const rx = layout.width * shape.rxOfWidth;
  const ry = layout.height * shape.ryOfHeight;
  return (
    <RadialGradient
      id={id}
      gradientUnits="userSpaceOnUse"
      cx={cx}
      cy={cy}
      r={ry}
      gradientTransform={`translate(${cx} ${cy}) scale(${rx / ry} 1) translate(${-cx} ${-cy})`}
    >
      <Stop offset={shape.hiAt} stopColor={launchPage.paperHi[scheme]} />
      <Stop offset={shape.paperAt} stopColor={launchPage.paper[scheme]} />
      <Stop offset={1} stopColor={launchPage.paperLo[scheme]} />
    </RadialGradient>
  );
}

function RoundedRect({ rect, stroke, width }: { rect: PageRect; stroke: string; width: number }) {
  return (
    <Rect
      x={rect.x}
      y={rect.y}
      width={rect.width}
      height={rect.height}
      rx={rect.corner}
      ry={rect.corner}
      fill="none"
      stroke={stroke}
      strokeWidth={width}
    />
  );
}

/**
 * The paper of the page with the opening cut out of it: its flat colour, its light (which comes
 * with the gold), and the edge of the water once the drop has landed. Drawn again only while the
 * opening widens (its path is the only value that changes).
 */
export function PagePaper({
  frame,
  hole,
  layout,
  scheme,
}: {
  frame: SharedValue<LaunchFrame>;
  hole: DerivedValue<string>;
  layout: PageLayout;
  scheme: Scheme;
}) {
  const light = useSvgId('launch-paper-light');
  const { width, height } = layout;
  const flat = useAnimatedProps(() => ({ d: paperPath(width, height, hole.get()) }));
  const lit = useAnimatedProps(() => ({
    d: paperPath(width, height, hole.get()),
    fillOpacity: frame.get().paperLight,
  }));
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Defs>
        <PaperGradient id={light} scheme={scheme} layout={layout} />
      </Defs>
      <AnimatedPath fill={launchPage.paper[scheme]} fillRule="evenodd" animatedProps={flat} />
      <AnimatedPath fill={`url(#${light})`} fillRule="evenodd" animatedProps={lit} />
    </Svg>
  );
}

/**
 * The grain of the paper over the page (fibres repeated from one tile computed once), with the
 * opening cut out, as the paper is. Above the gold and under the ink: the gold reads matte.
 */
export function PageGrain({
  frame,
  hole,
  layout,
  scheme,
}: {
  frame: SharedValue<LaunchFrame>;
  hole: DerivedValue<string>;
  layout: PageLayout;
  scheme: Scheme;
}) {
  const id = useSvgId('launch-fibres');
  const { width, height } = layout;
  const strength = G_.fibreOpacity[scheme];
  const animatedProps = useAnimatedProps(() => ({
    d: paperPath(width, height, hole.get()),
    fillOpacity: frame.get().paperLight * strength,
  }));
  const { fibres } = grainTiles();
  return (
    <Svg testID="launch-grain" width={width} height={height} style={StyleSheet.absoluteFill}>
      <Defs>
        <Pattern
          id={id}
          patternUnits="userSpaceOnUse"
          x={0}
          y={0}
          width={G_.fibreTile}
          height={G_.fibreTile}
        >
          {fibres.map((fibre, index) => (
            <Line
              key={index}
              x1={fibre.x1}
              y1={fibre.y1}
              x2={fibre.x2}
              y2={fibre.y2}
              stroke={G_.fibre[scheme]}
              strokeWidth={fibre.width}
              strokeOpacity={fibre.opacity}
              strokeLinecap="round"
            />
          ))}
        </Pattern>
      </Defs>
      <AnimatedPath fill={`url(#${id})`} fillRule="evenodd" animatedProps={animatedProps} />
    </Svg>
  );
}

/**
 * The edge of the water on the paper (D140, second round): no contour at all. The page is cut
 * along the edge's line, and the band inside it is given back to the paper in a few strokes of
 * that same line, each reaching less far and weighing more, so that the paper dissolves into the
 * water over about a hundred points, as the mockup's veil does. Under them, the water's own tint
 * soaks the wet paper, wide and weak. Nothing is drawn lit: the light is the garden's.
 */
export function WetEdge({
  hole,
  band,
  layout,
  scheme,
}: {
  hole: DerivedValue<string>;
  band: DerivedValue<number>;
  layout: PageLayout;
  scheme: Scheme;
}) {
  const soak = EDGE.soak.color[scheme];
  const paper = launchPage.paper[scheme];
  // One stroke of the same line per step: only its `d` and its width change, once a frame.
  const steps = useMemo(
    () => [
      ...[EDGE.soak.wide, EDGE.soak.near].map((step) => ({ ...step, color: soak })),
      ...EDGE.fade.map((step) => ({ ...step, color: paper })),
    ],
    [soak, paper],
  );
  return (
    <Svg width={layout.width} height={layout.height} style={StyleSheet.absoluteFill}>
      {steps.map((step, index) => (
        <WetEdgeStroke
          key={index}
          hole={hole}
          band={band}
          depth={step.depth}
          color={step.color}
          opacity={step.opacity}
        />
      ))}
    </Svg>
  );
}

/** One stroke of the edge: the whole line, as wide as twice how far into the band it reaches. */
function WetEdgeStroke({
  hole,
  band,
  depth,
  color,
  opacity,
}: {
  hole: DerivedValue<string>;
  band: DerivedValue<number>;
  depth: number;
  color: string;
  opacity: number;
}) {
  const animatedProps = useAnimatedProps(() => ({
    d: hole.get(),
    strokeWidth: 2 * depth * band.get(),
  }));
  return (
    <AnimatedPath
      fill="none"
      stroke={color}
      strokeOpacity={opacity}
      strokeLinejoin="round"
      animatedProps={animatedProps}
    />
  );
}

/** The gold rule of the page and its four fleurons. Drawn once; only its opacity changes. */
export const PageRule = memo(function PageRule({
  layout,
  scheme,
}: {
  layout: PageLayout;
  scheme: Scheme;
}) {
  const gold = useSvgId('launch-rule-gold');
  const { frame } = layout;
  return (
    <Svg width={layout.width} height={layout.height} style={StyleSheet.absoluteFill}>
      <Defs>
        <GoldGradient id={gold} scheme={scheme} />
      </Defs>
      <RoundedRect rect={frame.outer} stroke={`url(#${gold})`} width={F.outer} />
      <RoundedRect rect={frame.inner} stroke={`url(#${gold})`} width={F.inner} />
      {frame.fleurons.map((fleuron) => (
        <G key={`${fleuron.x},${fleuron.y}`} transform={`translate(${fleuron.x} ${fleuron.y})`}>
          <Polygon
            points={frame.fleuron}
            fill={`url(#${gold})`}
            stroke={launchPage.paper[scheme]}
            strokeWidth={F.fleuronLine}
          />
        </G>
      ))}
    </Svg>
  );
});

/**
 * The medallion, a shamsa (the mockup's level 2): rays of the water's blue with gold tips, the
 * scalloped rim of matte gold, the band of water with its interlace, the field, the star of the
 * mushaf, the circle around the name. About twenty vectors, computed once (`pageLayout`), drawn
 * once; only its opacity changes.
 */
export const Medallion = memo(function Medallion({
  layout,
  scheme,
}: {
  layout: PageLayout;
  scheme: Scheme;
}) {
  const gold = useSvgId('launch-medallion-gold');
  const specks = useSvgId('launch-specks');
  const { medallion: m, centre, scale: S } = layout;
  const gm = `url(#${gold})`;
  const goldDeep = launchPage.gold[scheme][0];
  const { specks: speckList } = grainTiles();
  return (
    <Svg width={layout.width} height={layout.height} style={StyleSheet.absoluteFill}>
      <Defs>
        <GoldGradient id={gold} scheme={scheme} />
        <Pattern
          id={specks}
          patternUnits="userSpaceOnUse"
          x={0}
          y={0}
          width={G_.speckTile}
          height={G_.speckTile}
        >
          {speckList.map((speck, index) => (
            <Circle
              key={index}
              cx={speck.x}
              cy={speck.y}
              r={speck.size}
              fill={G_.speck}
              fillOpacity={speck.opacity * G_.speckOpacity}
            />
          ))}
        </Pattern>
      </Defs>
      {m.rays.map((ray) => (
        <Line
          key={`${ray.x2},${ray.y2}`}
          x1={ray.x1}
          y1={ray.y1}
          x2={ray.x2}
          y2={ray.y2}
          stroke={launchPage.blueLit[scheme]}
          strokeWidth={ray.isLong ? M.rayWidth.long : M.rayWidth.short}
          strokeOpacity={M.rayOpacity}
          strokeLinecap="round"
        />
      ))}
      {m.rayTips.map((tip) => (
        <Circle key={`${tip.x},${tip.y}`} cx={tip.x} cy={tip.y} r={tip.size} fill={gm} />
      ))}
      <Path d={m.rim} fill={gm} />
      <Path d={m.rim} fill={`url(#${specks})`} />
      <Path
        d={m.rim}
        fill="none"
        stroke={goldDeep}
        strokeWidth={M.rimLine}
        strokeOpacity={M.rimLineOpacity}
      />
      <Circle
        cx={centre.x}
        cy={centre.y}
        r={m.band.middle}
        fill="none"
        stroke={launchPage.blue[scheme]}
        strokeWidth={m.band.width}
      />
      {m.ribbons.map((d) => (
        <Path key={d.slice(0, 24)} d={d} fill="none" stroke={gm} strokeWidth={M.ribbonWidth * S} />
      ))}
      {m.beads.map((bead) => (
        <Circle
          key={`${bead.x},${bead.y}`}
          cx={bead.x}
          cy={bead.y}
          r={bead.size}
          fill={launchPage.field[scheme]}
        />
      ))}
      <Circle
        cx={centre.x}
        cy={centre.y}
        r={m.band.inner}
        fill={launchPage.field[scheme]}
        stroke={gm}
        strokeWidth={M.fieldLine * S}
      />
      <Polygon
        points={m.starOuter}
        fill="none"
        stroke={gm}
        strokeWidth={M.starOuterLine.width * S}
      />
      <Polygon
        points={m.starInner}
        fill="none"
        stroke={gm}
        strokeWidth={M.starInnerLine.width}
        strokeOpacity={M.starInnerLine.opacity}
      />
      <Circle
        cx={centre.x}
        cy={centre.y}
        r={m.heart}
        fill={launchPage.field[scheme]}
        fillOpacity={M.heartOpacity}
      />
      <Circle
        cx={centre.x}
        cy={centre.y}
        r={m.heart}
        fill="none"
        stroke={gm}
        strokeWidth={M.heartLine}
        strokeOpacity={M.heartLineOpacity}
      />
    </Svg>
  );
});

/**
 * What hides the gold not yet settled: a disc of the page's own paper (its flat colour and its
 * light, exactly as the paper under it), drawn as a ring line as wide as the screen whose dash
 * shortens counter-clockwise from the top. The gold appears turning clockwise from the top (the
 * mockup's pie mask) with one value changing per frame, the dash's offset: no clip path is
 * animated (react-native-svg does not redraw a clip whose content moves).
 */
export function GoldCover({
  frame,
  layout,
  scheme,
}: {
  frame: SharedValue<LaunchFrame>;
  layout: PageLayout;
  scheme: Scheme;
}) {
  const light = useSvgId('launch-cover-light');
  const { width, height, centre } = layout;
  const ring = useMemo(() => {
    const farthest = Math.max(
      Math.hypot(centre.x, centre.y),
      Math.hypot(width - centre.x, centre.y),
      Math.hypot(centre.x, height - centre.y),
      Math.hypot(width - centre.x, height - centre.y),
    );
    // A line as wide as the disc's radius, on the circle at half of it, covers the whole disc.
    const middle = farthest / 2 + 1;
    const top = centre.y - middle;
    const bottom = centre.y + middle;
    return {
      width: 2 * middle,
      length: 2 * Math.PI * middle,
      // From the top, counter-clockwise (sweep flag 0), all the way round.
      d: `M${centre.x},${top}A${middle},${middle} 0 1 0 ${centre.x},${bottom}A${middle},${middle} 0 1 0 ${centre.x},${top}`,
    };
  }, [width, height, centre]);
  const length = ring.length;
  const flat = useAnimatedProps(() => ({ strokeDashoffset: frame.get().sweep * length }));
  const lit = useAnimatedProps(() => {
    const f = frame.get();
    return { strokeDashoffset: f.sweep * length, strokeOpacity: f.paperLight };
  });
  const shown = useAnimatedStyle(() => ({ opacity: frame.get().sweep < 1 ? 1 : 0 }));
  const dash = [length, length];
  return (
    <Animated.View
      testID="launch-gold-cover"
      style={[StyleSheet.absoluteFill, shown]}
      pointerEvents="none"
    >
      <Svg width={width} height={height}>
        <Defs>
          <PaperGradient id={light} scheme={scheme} layout={layout} />
        </Defs>
        <AnimatedPath
          d={ring.d}
          fill="none"
          stroke={launchPage.paper[scheme]}
          strokeWidth={ring.width}
          strokeDasharray={dash}
          animatedProps={flat}
        />
        <AnimatedPath
          d={ring.d}
          fill="none"
          stroke={`url(#${light})`}
          strokeWidth={ring.width}
          strokeDasharray={dash}
          animatedProps={lit}
        />
      </Svg>
    </Animated.View>
  );
}
