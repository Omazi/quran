import { memo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { skyLights, skyLightShapes } from '@/ui/sky-tokens';

import { skyBodiesOf, type MoonBody, type SunBody } from './sky-bodies';
import type { SkyState } from './sky-state';

export interface SkyLightsProps {
  /** The sky of the hour (`skyStateAt`). */
  sky: SkyState;
  testID?: string;
}

/**
 * The soft sun disc and its glow by day, the crescent by night (maquette-wow, `.sky-sun` and
 * `.sky-moon`, validated on 27 November 2026), laid on the sky's gradient under the garden. They
 * follow the hour like the gradient and move once a minute, so they are plain views: the 3D
 * engine draws only what moves every frame (stars, clouds). Decoration: hidden from VoiceOver
 * (images.md › decorative images), and still with Reduce Motion (nothing here moves by itself).
 */
export const SkyLights = memo(function SkyLights({ sky, testID = 'sky-lights' }: SkyLightsProps) {
  const view = useWindowDimensions();
  const { sun, moon } = skyBodiesOf(sky, view);
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={testID}
    >
      {sun !== null ? <Sun body={sun} testID={`${testID}-sun`} /> : null}
      {moon !== null ? <Moon body={moon} testID={`${testID}-moon`} /> : null}
    </View>
  );
});

function square(body: SunBody | MoonBody) {
  return {
    position: 'absolute' as const,
    left: body.center.x - body.size / 2,
    top: body.center.y - body.size / 2,
    width: body.size,
    height: body.size,
    opacity: body.opacity,
  };
}

function Sun({ body, testID }: { body: SunBody; testID: string }) {
  const half = body.size / 2;
  const colors = { core: skyLights.sunCore, tint: body.tint } as const;
  return (
    <View style={square(body)} testID={testID}>
      <Svg width={body.size} height={body.size}>
        <Defs>
          <RadialGradient
            id="sky-sun"
            cx={half}
            cy={half}
            r={half * Math.SQRT2}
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
        </Defs>
        <Circle cx={half} cy={half} r={half} fill="url(#sky-sun)" />
      </Svg>
    </View>
  );
}

function Moon({ body, testID }: { body: MoonBody; testID: string }) {
  const half = body.size / 2;
  const colors = { face: skyLights.moonFace, halo: skyLights.moonHalo } as const;
  const shadow = skyLightShapes.moonShadow;
  return (
    <View style={square(body)} testID={testID}>
      <Svg width={body.size} height={body.size}>
        <Defs>
          <RadialGradient
            id="sky-moon"
            cx={half}
            cy={half}
            r={half * Math.SQRT2}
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
        </Defs>
        <Circle cx={half} cy={half} r={half} fill="url(#sky-moon)" />
        <Circle
          cx={half + shadow.dx}
          cy={half + shadow.dy}
          r={shadow.radius}
          fill={body.shadow}
          fillOpacity={shadow.opacity}
        />
      </Svg>
    </View>
  );
}
