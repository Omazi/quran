import { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type DerivedValue } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { StillBed } from '@/features/garden/garden3d/still-bed';
import { wallBelowBed } from '@/features/garden/garden3d/still-bed-drawing';
import { StillLake } from '@/features/garden/garden3d/still-lake';
import { SkyGradient, entranceLook } from '@/ui';

import { horizonAt, type EntranceLayout } from './entrance-layout';
import type { EntranceFrame } from './entrance-timeline';
import type { LaunchLanding } from './launch-session';

/** A small seeded random sequence: the same stars and ripples on every opening. */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0;
    return s / 4294967296;
  };
}

/** The stars over the horizon at rest, drawn once (the mockup's `drawStars`). */
const Stars = memo(function Stars({ width, horizon }: { width: number; horizon: number }) {
  const { stars } = entranceLook;
  const dots = useMemo(() => {
    const random = seeded(stars.seed);
    return Array.from({ length: stars.count }, () => {
      const x = random() * width;
      const y = random() * horizon;
      const m = random();
      return {
        x,
        y,
        r: 0.35 + m * 0.95,
        o: (0.25 + 0.75 * m * m) * Math.min(1, (horizon - y) / 120),
      };
    });
  }, [width, horizon, stars.seed, stars.count]);
  return (
    <Svg width={width} height={horizon}>
      {dots.map((dot, index) => (
        <Circle key={index} cx={dot.x} cy={dot.y} r={dot.r} fill={stars.color} opacity={dot.o} />
      ))}
    </Svg>
  );
});

/**
 * The world the entrance comes down into (D149): the sky of the hour and its lights, the ground
 * meeting it at a horizon that comes down to its place, and the island — the still picture of the
 * garden at rest, growing to its size at rest (the garden's camera is orthographic: coming down is
 * growing). All of it the landing screen's own, so that the last frame is that screen at rest.
 */
export function EntranceScenery({
  frame,
  layout,
  landing,
}: {
  frame: DerivedValue<EntranceFrame>;
  layout: EntranceLayout;
  landing: LaunchLanding | null;
}) {
  const { width, height, horizonAt: rest, picture, lift } = layout;
  const night = (landing?.night ?? 0) >= 0.5;
  const depth = height - rest;
  // Everything over the horizon goes down with it.
  const above = useAnimatedStyle(() => ({
    transform: [{ translateY: horizonAt(layout, frame.get().horizon) - rest }],
  }));
  const lake = useAnimatedStyle(() => ({
    transform: [{ scaleY: (height - horizonAt(layout, frame.get().horizon)) / depth }],
  }));
  const island = useAnimatedStyle(() => {
    const f = frame.get();
    return { transform: [{ translateY: lift * (1 - f.descent) }, { scale: f.islandScale }] };
  });
  if (landing === null) return null;
  const { sky, ground } = landing;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="launch-scenery">
      <SkyGradient top={sky.top} mid={sky.mid} low={sky.low} bottom={sky.bottom} />
      <Animated.View style={[StyleSheet.absoluteFill, above]}>
        {night ? <Stars width={width} horizon={rest} /> : null}
        {landing.lights?.() ?? null}
      </Animated.View>
      <Animated.View
        style={[styles.lake, { top: rest, height: depth, transformOrigin: 'bottom' }, lake]}
      >
        {ground.bed === undefined || ground.frame === undefined ? (
          <StillLake
            width={width}
            depth={depth}
            far={ground.far}
            near={ground.near}
            skyLow={sky.low}
            isNight={night}
            isWater={ground.isWater}
          />
        ) : (
          <StillBed scene={ground.bed} frame={ground.frame} />
        )}
      </Animated.View>
      {picture === null ? null : (
        <Animated.View
          style={[
            styles.island,
            { left: picture.x, top: picture.y, width: picture.width, height: picture.height },
            island,
          ]}
          testID="launch-island"
        >
          {landing.picture()}
          {/* The island's wall under the bed's level is the bed's, as on the home at rest (D165). */}
          {ground.bed === undefined || ground.frame === undefined ? null : (
            <View
              style={[
                styles.wall,
                { left: -picture.x, top: rest - picture.y, width, height: depth },
              ]}
            >
              <StillBed
                scene={ground.bed}
                frame={ground.frame}
                clip={wallBelowBed(ground.frame, { width, height })}
                testID="launch-island-wall"
              />
            </View>
          )}
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  lake: { position: 'absolute', left: 0, right: 0 },
  island: { position: 'absolute' },
  wall: { position: 'absolute' },
});
