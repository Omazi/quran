import { useMemo } from 'react';
import { StyleSheet, View, useColorScheme, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue } from 'react-native-reanimated';

import { mixHex } from '@/features/garden';
import { launchColors, launchInk } from '@/ui';

import { LaunchDrop, LaunchMark, DROP_CENTRE_IN_BOX } from './launch-mark';
import { LaunchRipple, RisingWater, type RippleGeometry } from './launch-ripple';
import { thresholdFrom, type ThresholdAsk } from './launch-session';
import { LAUNCH_SETTINGS, launchFrame, type LaunchPlan } from './launch-timeline';
import { useHourLight } from './use-hour-light';
import type { LaunchClock, LaunchState } from './use-launch';

/** How far past the farthest corner the opening goes before it is done (mockup: 12 points). */
const REACH_MARGIN = 12;
/** The swell of water around the opening: the water, lit a fifth by the hour (mockup). */
const CREST_LIGHT = 0.2;

export type LaunchOverlayProps = Pick<
  LaunchState,
  'plan' | 'isLeaving' | 'clock' | 'onLayout' | 'onTouch'
> & {
  /** The ink of the name (`LAUNCH_SETTINGS.ink` unless a test says). */
  ink?: 'gold' | 'white';
  /** Where the threshold's water rises from (D113); the last threshold asked's unless given. */
  from?: ThresholdAsk['from'];
};

/**
 * « La goutte d'encre » (D76), over the whole app until the first screen is revealed. It takes over
 * from the native launch screen, which is the same flat water colour in both appearances
 * (app.json), so nothing shows at the hand-over (launching.md › Launch screens). Hidden from
 * VoiceOver and saying nothing: the app under it is what VoiceOver reads. A touch anywhere resolves
 * it in 0.32 s once the app is ready (motion.md › Let people cancel motion); it lets touches
 * through as soon as the water opens.
 */
export function LaunchOverlay({
  plan,
  isLeaving,
  clock,
  onLayout,
  onTouch,
  ink = LAUNCH_SETTINGS.ink,
  from,
}: LaunchOverlayProps) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const water = launchColors.water[scheme];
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
        <View style={[StyleSheet.absoluteFill, { backgroundColor: water }]} />
      ) : (
        <LaunchScene
          plan={plan}
          clock={clock}
          scheme={scheme}
          ink={ink}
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
  ink,
  from,
}: {
  plan: LaunchPlan;
  clock: LaunchClock;
  scheme: 'light' | 'dark';
  ink: 'gold' | 'white';
  from: ThresholdAsk['from'];
}) {
  const { width, height } = useWindowDimensions();
  const water = launchColors.water[scheme];
  const pool = launchInk.pool[scheme];
  const inkColor = launchInk.ink[ink];
  const inkLight = launchInk.light[ink];
  const hourLight = useHourLight(inkLight);
  const crest = useMemo(() => mixHex(water, hourLight, CREST_LIGHT), [water, hourLight]);
  const isStill = plan.motion === 'reduced';
  const timeline = plan.timeline;

  const box = useMemo(() => {
    const left = (width - launchInk.markWidth) / 2;
    const top = height * launchInk.markTopShare;
    return { left, top };
  }, [width, height]);
  const at: RippleGeometry = useMemo(() => {
    const x = box.left + DROP_CENTRE_IN_BOX.x;
    const y = box.top + DROP_CENTRE_IN_BOX.y + timeline.fall;
    const corners: readonly (readonly [number, number])[] = [
      [0, 0],
      [width, 0],
      [0, height],
      [width, height],
    ];
    const reach = Math.max(...corners.map(([cx, cy]) => Math.hypot(cx - x, cy - y))) + REACH_MARGIN;
    return { x, y, reach, width, height };
  }, [box, timeline.fall, width, height]);

  const { t, readyAt, touchAt } = clock;
  // The whole launch, once per frame, on the UI thread: every piece below reads it.
  const frame = useDerivedValue(() => launchFrame(t.get(), plan, readyAt.get(), touchAt.get()));

  // The flat water under everything until the water opens or starts to fade: the first frame is
  // the native launch screen's colour even before anything is drawn.
  const ground = useAnimatedStyle(() => {
    const f = frame.get();
    return {
      backgroundColor: f.front > 0 || f.overlayOpacity < 1 || f.rise < 1 ? 'transparent' : water,
    };
  });
  const placed = { transform: [{ translateX: box.left }, { translateY: box.top }] };

  return (
    <Animated.View
      testID="launch-water"
      style={[StyleSheet.absoluteFill, ground]}
      pointerEvents="none"
    >
      {plan.kind === 'threshold' && plan.motion !== 'reduced' ? (
        <RisingWater
          frame={frame}
          // The bottom of the screen when the button's place is not known.
          from={from ?? { x: width / 2, y: height }}
          width={width}
          height={height}
          water={water}
        />
      ) : null}
      <LaunchRipple
        frame={frame}
        at={at}
        water={water}
        pool={pool}
        light={hourLight}
        crest={crest}
      />
      <View style={[styles.box, placed]}>
        <LaunchMark
          frame={frame}
          timeline={timeline}
          ink={inkColor}
          light={inkLight}
          isStill={isStill}
        />
      </View>
      <View style={[styles.box, placed]}>
        <LaunchDrop frame={frame} timeline={timeline} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // The water opens where the drop fell, whatever the direction of the interface's writing.
  ltr: { direction: 'ltr' },
  box: { position: 'absolute', top: 0, left: 0 },
});
