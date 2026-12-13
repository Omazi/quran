import { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, Path, RadialGradient, Stop } from 'react-native-svg';

import { entranceLook } from '@/ui';

import { mixHex } from '../sky/sky-state';

/** A small seeded random sequence: the same ripples every time. */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0;
    return s / 4294967296;
  };
}

/** `#rrggbb` with an opacity, as `#rrggbbaa`, for a CSS gradient. */
function withOpacity(hex: string, opacity: number): string {
  const alpha = Math.round(Math.max(0, Math.min(1, opacity)) * 255);
  return `${hex}${alpha.toString(16).padStart(2, '0')}`;
}

export interface StillLakeProps {
  readonly width: number;
  /** From the horizon to the bottom of the screen, in points. */
  readonly depth: number;
  /** The ground's colour at the horizon and close to the viewer. */
  readonly far: string;
  readonly near: string;
  /**
   * The sky's foot colour. Unused since D152: the ground's top is transparent, so the sky at the
   * horizon's own height shows there, as on the home at rest.
   */
  readonly skyLow: string;
  readonly isNight: boolean;
  /** Ripples on water; none on an earth. */
  readonly isWater: boolean;
}

/**
 * The ground the still garden rests on before its 3D (D149, the mockup's `drawLake`): from the
 * horizon down, its far colour to its near one, lying ripples on the water, and a line of light
 * where it meets the sky. It fills its box (the horizon is its top edge). The entrance draws it
 * as it comes down, and the home under the still picture until the 3D lake fades over it, so that
 * the end of the descent is the home at rest exactly. Decorative.
 */
export const StillLake = memo(function StillLake({
  width,
  depth,
  far,
  near,
  isNight,
  isWater,
}: StillLakeProps) {
  const { ripples, horizonLine } = entranceLook;
  const paths = useMemo(() => {
    if (!isWater || !(depth > 0)) return null;
    const random = seeded(ripples.seed);
    let light = '';
    let dark = '';
    for (let i = 0; i < ripples.count; i += 1) {
      const k = random() ** 1.9;
      const y = 2 + k * depth;
      const x = random() * width - 20;
      const length = 14 + 70 * k * random();
      const thick = 0.35 + k;
      const line = `M${x.toFixed(1)} ${y.toFixed(1)}h${length.toFixed(1)}v${thick.toFixed(2)}h${(-length).toFixed(1)}z`;
      if (random() < 0.55) light += line;
      else dark += line;
    }
    return { light, dark };
  }, [isWater, width, depth, ripples.seed, ripples.count]);
  // The ground melts in from the horizon over `fade` points: the sky shows at its top (D152).
  const fadeEnd = depth > 0 ? Math.min(100, (horizonLine.fade / depth) * 100) : 0;
  const ground = `linear-gradient(180deg, ${withOpacity(far, 0)} 0%, ${far} ${fadeEnd.toFixed(2)}%, ${mixHex(far, near, 0.45)} 32%, ${near} 100%)`;
  const lineOpacity = isNight ? horizonLine.night : horizonLine.day;
  const line = `linear-gradient(180deg, ${withOpacity(horizonLine.color, 0)} 0%, ${withOpacity(horizonLine.color, lineOpacity)} 50%, ${withOpacity(horizonLine.color, 0)} 100%)`;
  return (
    <View
      style={[StyleSheet.absoluteFill, { backgroundImage: ground }]}
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="still-lake"
    >
      {paths === null ? null : (
        <Svg width={width} height={depth} preserveAspectRatio="none" testID="still-lake-ripples">
          <Path
            d={paths.light}
            fill={ripples.light.color}
            opacity={isNight ? ripples.light.night : ripples.light.day}
          />
          <Path
            d={paths.dark}
            fill={ripples.dark.color}
            opacity={isNight ? ripples.dark.night : ripples.dark.day}
          />
        </Svg>
      )}
      <View
        style={[
          styles.line,
          { top: -horizonLine.fade, height: 2 * horizonLine.fade, backgroundImage: line },
        ]}
        testID="still-lake-horizon"
      />
    </View>
  );
});

/** The box of the still picture on screen, in points. */
export interface PictureBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** Where the island's shadow lies for a still picture laid in `picture`: in front of it, on its axis. */
export function islandShadowOf(picture: PictureBox): {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
} {
  const { centreY, halfWidth, halfHeight } = entranceLook.islandShadow;
  return {
    cx: picture.left + picture.width / 2,
    cy: picture.top + picture.height * centreY,
    rx: picture.width * halfWidth,
    ry: picture.height * halfHeight,
  };
}

export interface IslandShadowProps {
  readonly picture: PictureBox;
  /** The view the shadow is drawn in, in points. */
  readonly width: number;
  readonly height: number;
  readonly isWater: boolean;
}

/**
 * The soft shadow the 3D earth has in front of the island in the morning light, drawn under the
 * still picture (D150) so that the 3D garden fading over it does not darken the earth. None on
 * the lake: the water's reflection is the picture's, and the home on its lake is drawn as before.
 * Decorative.
 */
export const IslandShadow = memo(function IslandShadow({
  picture,
  width,
  height,
  isWater,
}: IslandShadowProps) {
  if (isWater || !(width > 0) || !(height > 0)) return null;
  const { color, opacity } = entranceLook.islandShadow;
  const shadow = islandShadowOf(picture);
  return (
    <Svg
      width={width}
      height={height}
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="still-island-shadow"
    >
      <Defs>
        <RadialGradient id="islandShadow" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor={color} stopOpacity={opacity} />
          <Stop offset="0.55" stopColor={color} stopOpacity={opacity * 0.6} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse
        cx={shadow.cx}
        cy={shadow.cy}
        rx={shadow.rx}
        ry={shadow.ry}
        fill="url(#islandShadow)"
      />
    </Svg>
  );
});

const styles = StyleSheet.create({
  line: { position: 'absolute', left: 0, right: 0 },
});
