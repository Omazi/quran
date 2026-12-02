import { useId, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { getWritingDirection } from '../direction';
import { glassTones, memorialShapes } from '../tokens';
import { useColors } from '../use-colors';

/** One part of a shared khatma, as the ring shows it. */
export interface RingPart {
  readonly status: 'free' | 'reading' | 'done';
  /** How much of a part being read is read, 0 to 1 (ignored for the others). */
  readonly fraction: number;
}

export interface PartsRingProps {
  /** The parts in order, clockwise from the top (anticlockwise in right-to-left). */
  parts: readonly RingPart[];
  /**
   * `card`: the khatma's card (66). `completion`: the card of a completed khatma (106). `scene`:
   * around the garden, on the twilight (ui-award `memorial`, D94), `diameter` across.
   */
  size: 'card' | 'completion' | 'scene';
  /** The diameter of the `scene` ring, from the screen's width. */
  diameter?: number;
  /** What the ring measures, for screen readers: "Khatma pour Abdallah". */
  accessibilityLabel: string;
  /** The value in words: "4 juz sur 30". Screen readers say it instead of the arcs. */
  accessibilityValue: string;
  /** The emblem in the middle. */
  children?: ReactNode;
  testID?: string;
}

const FREE_DASH = '1.5 3';

/** The arc of a circle from one angle to another (degrees, 0 at the top, clockwise). */
function arc(centre: number, radius: number, from: number, to: number): string {
  const point = (degrees: number) => {
    const radians = ((degrees - 90) * Math.PI) / 180;
    return `${(centre + radius * Math.cos(radians)).toFixed(2)} ${(
      centre +
      radius * Math.sin(radians)
    ).toFixed(2)}`;
  };
  return `M${point(from)}A${radius} ${radius} 0 0 1 ${point(to)}`;
}

/**
 * The ring of the parts of a shared khatma (lire-pour-un-defunt, `ring()`): one short arc per
 * part around an emblem, gold for a part read, water for the share read of a part under way on a
 * faint track, a dotted faint arc for a part nobody holds. A picture of a count always written
 * beside it, never the only way to know it (color.md › Inclusive color): screen readers hear it as
 * one progress element with its value in words. In right-to-left it turns the other way
 * (right-to-left.md › Controls: flip controls that show progress).
 */
export function PartsRing({
  parts,
  size,
  diameter: sceneDiameter,
  accessibilityLabel,
  accessibilityValue,
  children,
  testID,
}: PartsRingProps) {
  const colors = useColors();
  const gradientId = `ring-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  if (size === 'scene') {
    return (
      <SceneRing
        parts={parts}
        diameter={sceneDiameter ?? memorialShapes.sceneRingMost}
        gradientId={gradientId}
        accessibilityLabel={accessibilityLabel}
        accessibilityValue={accessibilityValue}
        testID={testID}
      >
        {children}
      </SceneRing>
    );
  }
  const diameter = size === 'card' ? memorialShapes.ring : memorialShapes.completionRing;
  const stroke = size === 'card' ? memorialShapes.ringStroke : memorialShapes.completionRingStroke;
  const centre = diameter / 2;
  const radius = centre - memorialShapes.ringPad;
  const step = 360 / Math.max(1, parts.length);
  const gap = memorialShapes.ringGapDegrees;
  const isMirrored = getWritingDirection() === 'rtl';
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: accessibilityValue }}
      style={[styles.ring, { width: diameter, height: diameter }]}
      testID={testID}
    >
      <Svg
        width={diameter}
        height={diameter}
        style={[StyleSheet.absoluteFill, isMirrored ? styles.mirrored : null]}
      >
        {parts.map((part, index) => {
          const from = index * step + gap;
          const to = (index + 1) * step - gap;
          const whole = arc(centre, radius, from, to);
          if (part.status === 'done') {
            return (
              <Path
                key={index}
                d={whole}
                stroke={colors.ornamentLine}
                strokeWidth={stroke}
                strokeLinecap="round"
                fill="none"
              />
            );
          }
          return (
            <Path
              key={index}
              d={whole}
              stroke={colors.glassDivider}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={part.status === 'free' ? FREE_DASH : undefined}
              fill="none"
            />
          );
        })}
        {parts.map((part, index) => {
          const read = Math.min(1, Math.max(0, part.fraction));
          if (part.status !== 'reading' || read <= 0) return null;
          const from = index * step + gap;
          const to = (index + 1) * step - gap;
          return (
            <Path
              key={`read-${index}`}
              d={arc(centre, radius, from, from + (to - from) * read)}
              stroke={colors.water}
              strokeWidth={stroke}
              strokeLinecap="round"
              fill="none"
            />
          );
        })}
      </Svg>
      {children}
    </View>
  );
}

/**
 * The ring of thirty around the garden (ui-award `memorial`, `ring30`, D94): one arc per part on
 * the twilight, 9 points of sky between two; a part read in gold, from its light to its depth,
 * and a little wider; a part a relative holds in the light of the water, whole; a free part in a
 * faint line of light. The counts are written under it in a legend (color.md › Inclusive color).
 */
function SceneRing({
  parts,
  diameter,
  gradientId,
  accessibilityLabel,
  accessibilityValue,
  children,
  testID,
}: {
  parts: readonly RingPart[];
  diameter: number;
  gradientId: string;
  accessibilityLabel: string;
  accessibilityValue: string;
  children?: ReactNode;
  testID?: string;
}) {
  const colors = useColors();
  const centre = diameter / 2;
  const radius = centre - memorialShapes.sceneRingDoneStroke;
  const step = 360 / Math.max(1, parts.length);
  // Half the gap at each end of an arc, as an angle on this circle.
  const gap = ((memorialShapes.sceneRingGap / (2 * Math.PI * radius)) * 360) / 2;
  const isMirrored = getWritingDirection() === 'rtl';
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: accessibilityValue }}
      style={[styles.ring, { width: diameter, height: diameter }]}
      testID={testID}
    >
      <Svg
        width={diameter}
        height={diameter}
        style={[StyleSheet.absoluteFill, isMirrored ? styles.mirrored : null]}
      >
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <Stop offset={0} stopColor={colors.goldLight} />
            <Stop offset={1} stopColor={colors.goldB} />
          </LinearGradient>
        </Defs>
        {parts.map((part, index) => {
          const d = arc(centre, radius, index * step + gap, (index + 1) * step - gap);
          const stroke =
            part.status === 'done'
              ? `url(#${gradientId})`
              : part.status === 'reading'
                ? colors.waterLight
                : glassTones.night.rim;
          return (
            <Path
              key={index}
              d={d}
              stroke={stroke}
              strokeWidth={
                part.status === 'done'
                  ? memorialShapes.sceneRingDoneStroke
                  : memorialShapes.sceneRingStroke
              }
              strokeLinecap="round"
              fill="none"
            />
          );
        })}
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { alignItems: 'center', justifyContent: 'center' },
  mirrored: { transform: [{ scaleX: -1 }] },
});
