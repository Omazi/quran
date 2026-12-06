import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { getWritingDirection } from '../direction';
import { skyLightShapes, skyLights } from '../sky-tokens';
import { storySunShape, storySuns, type StorySunName } from '../tokens';
import { useAppearance } from '../use-colors';

export interface StorySunLightProps {
  /** The sky whose sun this is (`storySuns`). */
  name: StorySunName;
  /** The screen it stands on, in points. */
  width: number;
  height: number;
  /** The night draws the halo only, dimmed; defaults to the appearance in force. */
  appearance?: 'light' | 'dark';
  /**
   * The lowest its centre may stand, in points from the top: above the words of the page, which
   * it never touches (D122). Absent: where the mockup puts it.
   */
  lowestY?: number;
  testID?: string;
}

/**
 * The one light of a sky of the presentation and of the account's dawn (ui-award `.sky .sun`,
 * D98: « une seule lumière »): a wide halo of its tint and a small white disc, where the mockup
 * puts the sun of that sky. Its place is physical but mirrored in right to left, as the mockup
 * does, so that it keeps off the title. By night only a dim halo stays (`storySunShape.nightHalo`).
 * Drawn once; whoever shows it fades it with an opacity. Decoration: screen readers never reach
 * it, touches go through (images.md › decorative images).
 */
export function StorySunLight({
  name,
  width,
  height,
  appearance,
  lowestY,
  testID,
}: StorySunLightProps) {
  const inForce = useAppearance();
  const isNight = (appearance ?? inForce) === 'dark';
  const sun = storySuns[name];
  const id = `story-sun-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  const x = (getWritingDirection() === 'rtl' ? 1 - sun.x : sun.x) * width;
  const y = Math.min(sun.y * height, lowestY ?? Infinity);
  const { haloReach, disc, discWhiteUntil, glowReach, glowAlpha, nightHalo } = storySunShape;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
      testID={testID}
    >
      <Svg width={width} height={height}>
        <Defs>
          <RadialGradient id={`${id}-halo`}>
            {skyLightShapes.halo.map((stop) => (
              <Stop key={stop.at} offset={stop.at} stopColor={sun.tint} stopOpacity={stop.alpha} />
            ))}
          </RadialGradient>
          <RadialGradient id={`${id}-glow`}>
            <Stop offset={0} stopColor={sun.tint} stopOpacity={glowAlpha} />
            <Stop offset={1} stopColor={sun.tint} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={`${id}-disc`}>
            <Stop offset={0} stopColor={skyLights.sunCore} stopOpacity={1} />
            <Stop offset={discWhiteUntil} stopColor={skyLights.sunCore} stopOpacity={1} />
            <Stop offset={1} stopColor={sun.tint} stopOpacity={1} />
          </RadialGradient>
        </Defs>
        <Circle
          cx={x}
          cy={y}
          r={haloReach * sun.halo}
          fill={`url(#${id}-halo)`}
          opacity={isNight ? nightHalo : 1}
          testID={testID === undefined ? undefined : `${testID}-halo`}
        />
        {isNight ? null : (
          <>
            <Circle cx={x} cy={y} r={glowReach} fill={`url(#${id}-glow)`} />
            <Circle
              cx={x}
              cy={y}
              r={disc}
              fill={`url(#${id}-disc)`}
              testID={testID === undefined ? undefined : `${testID}-disc`}
            />
          </>
        )}
      </Svg>
    </View>
  );
}
