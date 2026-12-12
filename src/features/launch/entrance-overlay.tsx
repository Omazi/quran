import { useMemo } from 'react';
import { StyleSheet, View, useColorScheme, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue } from 'react-native-reanimated';

import { entranceLook } from '@/ui';

import { EntranceClouds } from './entrance-clouds';
import { entranceLayout } from './entrance-layout';
import { EntranceScenery } from './entrance-scenery';
import { entranceFrame } from './entrance-timeline';
import { BasinSplash, FallingDrop } from './entrance-water';
import { GoldName } from './gold-name';
import type { EntranceState } from './use-entrance';

export type EntranceOverlayProps = Pick<
  EntranceState,
  'motion' | 'isLeaving' | 'clock' | 'landing' | 'onLayout' | 'onTouch'
>;

/**
 * « On descend dans le jardin » (D149), over the whole app at the day's first opening. Its first
 * frame is the native launch screen's flat mist (app.json, light or dark as the phone is), so
 * nothing shows at the hand-over (launching.md › Launch screens: nearly identical to the first
 * screen). Decorative: hidden from VoiceOver and saying nothing (the home under it is what
 * VoiceOver reads; the name is a drawing, not text). A touch anywhere sends it away in 0.25 s
 * (motion.md › Let people cancel motion); it lets touches through as soon as the home's words come.
 */
export function EntranceOverlay({
  motion,
  isLeaving,
  clock,
  landing,
  onLayout,
  onTouch,
}: EntranceOverlayProps) {
  const appearance = useColorScheme() === 'dark' ? 'dark' : 'light';
  const mist = entranceLook.mist[appearance];
  const { width, height } = useWindowDimensions();
  const { t, readyAt, touchAt } = clock;
  const reduced = motion !== 'full';
  // The whole entrance, once per frame, on the UI thread: every layer below reads it.
  const frame = useDerivedValue(() =>
    entranceFrame(t.get(), reduced ? 'reduced' : 'full', readyAt.get(), touchAt.get()),
  );
  const whole = useAnimatedStyle(() => ({ opacity: frame.get().overlay }));
  const layout = useMemo(
    () => (width > 0 && height > 0 ? entranceLayout(width, height, landing) : null),
    [width, height, landing],
  );
  // The clouds follow the sky of the hour; the flat mist under them, the phone's appearance. In
  // the light appearance at night the light mist darkens into the night's clouds before they open.
  const theme = (landing?.night ?? (appearance === 'dark' ? 1 : 0)) >= 0.5 ? 'night' : 'day';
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
      {reduced || layout === null ? (
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: mist }, whole]} />
      ) : (
        <Animated.View style={[StyleSheet.absoluteFill, whole]} pointerEvents="none">
          <EntranceScenery frame={frame} layout={layout} landing={landing} />
          <BasinSplash frame={frame} layout={layout} />
          <EntranceClouds frame={frame} theme={theme} mist={mist} />
          <GoldName frame={frame} box={layout.name} isNight={theme === 'night'} />
          <FallingDrop frame={frame} layout={layout} />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // The descent is physical: it does not follow the direction of the interface's writing.
  ltr: { direction: 'ltr' },
});
