import { memo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, G, RadialGradient, Stop } from 'react-native-svg';

import { skyLights, skyLightShapes } from '@/ui/sky-tokens';

import { skyBodiesOf, type MoonBody, type SunBody } from './sky-bodies';
import type { SkyState } from './sky-state';

export interface SkyLightsProps {
  /** The sky of the hour (`skyStateAt`). */
  sky: SkyState;
  /** The highest the sun's centre may climb, in points (`SkyBodiesOptions.sunApex`). */
  sunApex?: number;
  /** Where the sun and the moon stand, whatever the hour (`SkyBodiesOptions.centre`). */
  centre?: { readonly x: number; readonly y: number };
  testID?: string;
}

/**
 * The soft sun disc and its glow by day, the crescent by night (maquette-wow, `.sky-sun` and
 * `.sky-moon`, validated on 27 November 2026), laid on the sky's gradient under the garden. They
 * follow the hour like the gradient and move once a minute, so they are plain views: the 3D
 * engine draws only what moves every frame (stars, clouds). Decoration: hidden from VoiceOver
 * (images.md › decorative images), and still with Reduce Motion (nothing here moves by itself).
 */
export const SkyLights = memo(function SkyLights({
  sky,
  sunApex,
  centre,
  testID = 'sky-lights',
}: SkyLightsProps) {
  const view = useWindowDimensions();
  const { sun, moon } = skyBodiesOf(sky, view, { sunApex, centre });
  // One drawing over the whole screen: the sky's positions are physical (the sun rises on the
  // left of the mockup), they do not follow the writing direction.
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={testID}
    >
      <Svg width={view.width} height={view.height}>
        <Defs>
          {sun !== null ? <SunHalo body={sun} /> : null}
          {sun !== null ? <SunLight body={sun} /> : null}
          {moon !== null ? <MoonLight body={moon} /> : null}
        </Defs>
        {sun !== null ? (
          <Circle
            cx={sun.center.x}
            cy={sun.center.y}
            r={sun.halo}
            fill="url(#sky-sun-halo)"
            opacity={sun.opacity}
            testID={`${testID}-sun-halo`}
          />
        ) : null}
        {sun !== null ? (
          <Circle
            cx={sun.center.x}
            cy={sun.center.y}
            r={sun.size / 2}
            fill="url(#sky-sun)"
            opacity={sun.opacity}
            testID={`${testID}-sun`}
          />
        ) : null}
        {moon !== null ? <Moon body={moon} testID={`${testID}-moon`} /> : null}
      </Svg>
    </View>
  );
});

function SunLight({ body }: { body: SunBody }) {
  const colors = { core: skyLights.sunCore, tint: body.tint } as const;
  return (
    <RadialGradient
      id="sky-sun"
      cx={body.center.x}
      cy={body.center.y}
      r={(body.size / 2) * Math.SQRT2}
      gradientUnits="userSpaceOnUse"
    >
      {skyLightShapes.sun.map((stop) => (
        <Stop
          key={stop.at}
          offset={stop.at}
          stopColor={colors[stop.color]}
          stopOpacity={stop.alpha}
        />
      ))}
    </RadialGradient>
  );
}

/**
 * The wide halo of the award redesign (ui-award `.sky .sun i`, D88) under the sun's disc: the sun
 * lights the air around it, more as it sets.
 */
function SunHalo({ body }: { body: SunBody }) {
  return (
    <RadialGradient
      id="sky-sun-halo"
      cx={body.center.x}
      cy={body.center.y}
      r={body.halo}
      gradientUnits="userSpaceOnUse"
    >
      {skyLightShapes.halo.map((stop) => (
        <Stop key={stop.at} offset={stop.at} stopColor={body.tint} stopOpacity={stop.alpha} />
      ))}
    </RadialGradient>
  );
}

function MoonLight({ body }: { body: MoonBody }) {
  const colors = { face: skyLights.moonFace, halo: skyLights.moonHalo } as const;
  return (
    <RadialGradient
      id="sky-moon"
      cx={body.center.x}
      cy={body.center.y}
      r={(body.size / 2) * Math.SQRT2}
      gradientUnits="userSpaceOnUse"
    >
      {skyLightShapes.moon.map((stop) => (
        <Stop
          key={stop.at}
          offset={stop.at}
          stopColor={colors[stop.color]}
          stopOpacity={stop.alpha}
        />
      ))}
    </RadialGradient>
  );
}

function Moon({ body, testID }: { body: MoonBody; testID: string }) {
  const shadow = skyLightShapes.moonShadow;
  return (
    <G opacity={body.opacity} testID={testID}>
      <Circle cx={body.center.x} cy={body.center.y} r={body.size / 2} fill="url(#sky-moon)" />
      <Circle
        cx={body.center.x + shadow.dx}
        cy={body.center.y + shadow.dy}
        r={shadow.radius}
        fill={body.shadow}
        fillOpacity={shadow.opacity}
      />
    </G>
  );
}
