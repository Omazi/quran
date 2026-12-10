import { useMemo } from 'react';
import { StyleSheet, View, useColorScheme, useWindowDimensions } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  type DerivedValue,
} from 'react-native-reanimated';

import { launchPage } from '@/ui';

import { LaunchDrop, LaunchMark } from './launch-mark';
import { GoldCover, Medallion, PageGrain, PagePaper, PageRule, WetEdge } from './launch-page';
import { thresholdFrom, type ThresholdAsk } from './launch-session';
import { launchFrame, type LaunchFrame, type LaunchPlan } from './launch-timeline';
import { pageLayout, wetEdgeBand, wetEdgePath, wetEdgeRadius } from './page-geometry';
import type { LaunchClock, LaunchState } from './use-launch';

export type LaunchOverlayProps = Pick<
  LaunchState,
  'plan' | 'isLeaving' | 'clock' | 'onLayout' | 'onTouch'
> & {
  /** Where the threshold's paper rises from (D113); the last threshold asked's unless given. */
  from?: ThresholdAsk['from'];
};

/**
 * « La page enluminée » (D140), over the whole app until the first screen is revealed. It takes
 * over from the native launch screen, which is the same flat paper (the warm black at night,
 * app.json), so nothing shows at the hand-over (launching.md › Launch screens). Decorative: hidden
 * from VoiceOver and saying nothing, as before (D76): the app under it is what VoiceOver reads, and
 * the name is a drawing, not text. A touch anywhere resolves it in 0.32 s once the app is ready
 * (motion.md › Let people cancel motion); it lets touches through as soon as the page opens.
 */
export function LaunchOverlay({
  plan,
  isLeaving,
  clock,
  onLayout,
  onTouch,
  from,
}: LaunchOverlayProps) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return (
    <View
      testID="launch-overlay"
      onLayout={onLayout}
      onTouchStart={onTouch}
      pointerEvents={isLeaving ? 'none' : 'auto'}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, styles.ltr]}
    >
      {plan === null ? (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: launchPage.paper[scheme] }]} />
      ) : (
        <LaunchScene
          plan={plan}
          clock={clock}
          scheme={scheme}
          from={from === undefined ? thresholdFrom() : from}
        />
      )}
    </View>
  );
}

function LaunchScene({
  plan,
  clock,
  scheme,
  from,
}: {
  plan: LaunchPlan;
  clock: LaunchClock;
  scheme: 'light' | 'dark';
  from: ThresholdAsk['from'];
}) {
  const { width, height } = useWindowDimensions();
  const layout = useMemo(() => pageLayout(width, height), [width, height]);
  const paper = launchPage.paper[scheme];
  const timeline = plan.timeline;
  const isStill = plan.motion === 'reduced' || timeline.isDrawn;
  const { impact, reach } = layout;

  const { t, readyAt, touchAt } = clock;
  // The whole launch, once per frame, on the UI thread: every piece below reads it.
  const frame = useDerivedValue(() => launchFrame(t.get(), plan, readyAt.get(), touchAt.get()));
  // The edge of the water, computed once per frame for the paper, its grain and the edge itself.
  const hole = useDerivedValue(() => wetEdgePath(frame.get().front, impact, reach));
  // How wide its soft band is at that size: the width of every stroke that draws it.
  const band = useDerivedValue(() => wetEdgeBand(wetEdgeRadius(frame.get().front, reach)));

  // The flat paper under everything until the page opens or starts to fade: the first frame is the
  // native launch screen's colour even before anything is drawn.
  const ground = useAnimatedStyle(() => {
    const f = frame.get();
    return {
      backgroundColor: f.front > 0 || f.overlayOpacity < 1 || f.rise < 1 ? 'transparent' : paper,
    };
  });
  // The threshold's paper rises as a disc first (`RisingPaper`); the page takes over once it covers
  // the screen (D113). The launch starts on it.
  const veil = useAnimatedStyle(() => {
    const f = frame.get();
    return { opacity: f.rise >= 1 ? f.overlayOpacity : 0 };
  });
  const rule = useAnimatedStyle(() => {
    const f = frame.get();
    return { opacity: f.frameOpacity * f.page };
  });
  const medallion = useAnimatedStyle(() => {
    const f = frame.get();
    return { opacity: f.medallionOpacity * f.page };
  });
  const drawn = useAnimatedStyle(() => ({ opacity: frame.get().page }));
  const nameBox = {
    left: layout.name.left,
    top: layout.name.top,
    width: layout.name.side,
    height: layout.name.side,
  };

  return (
    <Animated.View
      testID="launch-page"
      style={[StyleSheet.absoluteFill, ground]}
      pointerEvents="none"
    >
      {plan.kind === 'threshold' && plan.motion !== 'reduced' ? (
        <RisingPaper
          frame={frame}
          // The bottom of the screen when the button's place is not known.
          from={from ?? { x: width / 2, y: height }}
          width={width}
          height={height}
          paper={paper}
        />
      ) : null}
      <Animated.View style={[StyleSheet.absoluteFill, veil]}>
        <PagePaper frame={frame} hole={hole} layout={layout} scheme={scheme} />
        <Animated.View testID="launch-rule" style={[StyleSheet.absoluteFill, rule]}>
          <PageRule layout={layout} scheme={scheme} />
        </Animated.View>
        <Animated.View testID="launch-medallion" style={[StyleSheet.absoluteFill, medallion]}>
          <Medallion layout={layout} scheme={scheme} />
        </Animated.View>
        {timeline.isDrawn || plan.motion === 'reduced' ? null : (
          <GoldCover frame={frame} layout={layout} scheme={scheme} />
        )}
        <PageGrain frame={frame} hole={hole} layout={layout} scheme={scheme} />
        <WetEdge hole={hole} band={band} layout={layout} scheme={scheme} />
        <Animated.View style={[styles.box, nameBox, drawn]}>
          <LaunchMark
            frame={frame}
            timeline={timeline}
            side={layout.name.side}
            ink={launchPage.ink[scheme]}
            leaf={launchPage.leaf[scheme]}
            dots={launchPage.dots[scheme]}
            light={launchPage.nibLight}
            isStill={isStill}
          />
        </Animated.View>
        <View style={[styles.box, nameBox]}>
          <LaunchDrop
            frame={frame}
            timeline={timeline}
            side={layout.name.side}
            scale={layout.scale}
          />
        </View>
      </Animated.View>
    </Animated.View>
  );
}

/**
 * The threshold's paper rising from the button (D113, mockup: `clip-path: circle()` from the
 * button): a disc of the page's paper, as big as the farthest corner, scaled from nothing to whole,
 * transform only (animate skill › 4). Gone once it covers the screen, where the page takes over.
 */
function RisingPaper({
  frame,
  from,
  width,
  height,
  paper,
}: {
  frame: DerivedValue<LaunchFrame>;
  from: { readonly x: number; readonly y: number };
  width: number;
  height: number;
  paper: string;
}) {
  const reach = Math.max(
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
          left: from.x - reach,
          top: from.y - reach,
          width: 2 * reach,
          height: 2 * reach,
          borderRadius: reach,
          backgroundColor: paper,
        },
        style,
      ]}
      pointerEvents="none"
      testID="launch-rising-paper"
    />
  );
}

const styles = StyleSheet.create({
  // The page opens where the drop fell, whatever the direction of the interface's writing.
  ltr: { direction: 'ltr' },
  box: { position: 'absolute' },
  rising: { position: 'absolute' },
});
