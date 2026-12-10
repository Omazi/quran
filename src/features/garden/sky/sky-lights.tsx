import { memo, useId } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';

import { skyLights, skyLightShapes } from '@/ui/sky-tokens';

import { moonCrescentPath } from './moon-shape';
import {
  moonFaceRadius,
  skyBodiesOf,
  sunDiscRadius,
  type MoonBody,
  type SunBody,
} from './sky-bodies';
import type { SkyState } from './sky-state';

export interface SkyLightsProps {
  /** The sky of the hour (`skyStateAt`). */
  sky: SkyState;
  /** The highest the sun's centre may climb, in points (`SkyBodiesOptions.sunApex`). */
  sunApex?: number;
  /** Where the sun and the moon stand, whatever the hour (`SkyBodiesOptions.centre`). */
  centre?: { readonly x: number; readonly y: number };
  /**
   * Which part of the light to draw (D142). `all` (the home): everything. `glow`: the air around
   * the astre — the sun's wide halo and its light, the moon's glow — which a veil may darken
   * without harm. `body`: the astre itself, the sun's small bright disc and the moon's crescent,
   * which the profile draws OVER its veil so that it is an astre and not a grey glow. The body
   * is never wider than the room the words are kept clear of (`sunDiscRadius`, `moonFaceRadius`,
   * `HOME_SKY_BODY.radius`): drawing it over the veil cannot touch a word, so the contrast the
   * veil is worked out for (D137) is the same whichever way it is drawn.
   */
  layer?: 'all' | 'glow' | 'body';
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
  layer = 'all',
  testID = 'sky-lights',
}: SkyLightsProps) {
  const view = useWindowDimensions();
  const { sun, moon } = skyBodiesOf(sky, view, { sunApex, centre });
  // Each drawing names its own gradients: on the web they are elements of one page, found by id,
  // and the home's would fill the profile's sun where the home's stands (D137).
  const ids = gradientIds(useId());
  const drawsGlow = layer !== 'body';
  const drawsBody = layer !== 'glow';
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
          {sun !== null && drawsGlow ? <SunHalo body={sun} id={ids.halo} /> : null}
          {sun !== null && drawsGlow ? <SunLight body={sun} id={ids.sun} /> : null}
          {sun !== null && drawsBody ? <SunDisc body={sun} id={ids.disc} /> : null}
          {moon !== null && drawsGlow ? <MoonLight body={moon} id={ids.moon} /> : null}
        </Defs>
        {sun !== null && drawsGlow ? (
          <Circle
            cx={sun.center.x}
            cy={sun.center.y}
            r={sun.halo}
            fill={`url(#${ids.halo})`}
            opacity={sun.opacity}
            testID={`${testID}-sun-halo`}
          />
        ) : null}
        {sun !== null && drawsGlow ? (
          <Circle
            cx={sun.center.x}
            cy={sun.center.y}
            r={sun.size / 2}
            fill={`url(#${ids.sun})`}
            opacity={sun.opacity}
            testID={`${testID}-sun`}
          />
        ) : null}
        {sun !== null && drawsBody ? (
          <Circle
            cx={sun.center.x}
            cy={sun.center.y}
            r={sunDiscRadius(sun.size)}
            fill={`url(#${ids.disc})`}
            opacity={sun.opacity}
            testID={`${testID}-sun-disc`}
          />
        ) : null}
        {moon !== null ? (
          <Moon
            body={moon}
            fill={ids.moon}
            drawsGlow={drawsGlow}
            drawsBody={drawsBody}
            testID={`${testID}-moon`}
          />
        ) : null}
      </Svg>
    </View>
  );
});

/** The ids of one drawing's gradients, from React's id (letters and digits only, for `url(#…)`). */
function gradientIds(reactId: string): {
  sun: string;
  halo: string;
  disc: string;
  moon: string;
} {
  const key = reactId.replace(/[^A-Za-z0-9]/g, '');
  return {
    sun: `sky-sun-${key}`,
    halo: `sky-sun-halo-${key}`,
    disc: `sky-sun-disc-${key}`,
    moon: `sky-moon-${key}`,
  };
}

/** The sun's own body (D142): a small disc of its white core with a soft edge. */
function SunDisc({ body, id }: { body: SunBody; id: string }) {
  return (
    <RadialGradient
      id={id}
      cx={body.center.x}
      cy={body.center.y}
      r={sunDiscRadius(body.size)}
      gradientUnits="userSpaceOnUse"
    >
      {skyLightShapes.sunDisc.map((stop) => (
        <Stop
          key={stop.at}
          offset={stop.at}
          stopColor={skyLights.sunCore}
          stopOpacity={stop.alpha}
        />
      ))}
    </RadialGradient>
  );
}

function SunLight({ body, id }: { body: SunBody; id: string }) {
  const colors = { core: skyLights.sunCore, tint: body.tint } as const;
  return (
    <RadialGradient
      id={id}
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
function SunHalo({ body, id }: { body: SunBody; id: string }) {
  return (
    <RadialGradient
      id={id}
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

/** The moon's glow: the pale blue around and under the crescent, falling to nothing (D142). */
function MoonLight({ body, id }: { body: MoonBody; id: string }) {
  return (
    <RadialGradient
      id={id}
      cx={body.center.x}
      cy={body.center.y}
      r={(body.size / 2) * Math.SQRT2}
      gradientUnits="userSpaceOnUse"
    >
      {skyLightShapes.moonGlow.map((stop) => (
        <Stop
          key={stop.at}
          offset={stop.at}
          stopColor={skyLights.moonHalo}
          stopOpacity={stop.alpha}
        />
      ))}
    </RadialGradient>
  );
}

/**
 * The moon (D142): a cream crescent, drawn as a crescent, on its glow. Nothing is painted where
 * the shadow is — the sky shows through it — so no disc of the sky's colour lies on the glow.
 */
function Moon({
  body,
  fill,
  drawsGlow,
  drawsBody,
  testID,
}: {
  body: MoonBody;
  fill: string;
  drawsGlow: boolean;
  drawsBody: boolean;
  testID: string;
}) {
  return (
    <G opacity={body.opacity} testID={testID}>
      {drawsGlow ? (
        <Circle cx={body.center.x} cy={body.center.y} r={body.size / 2} fill={`url(#${fill})`} />
      ) : null}
      {drawsBody ? (
        <Path
          d={moonCrescentPath(body.center, moonFaceRadius(body.size))}
          fill={skyLights.moonFace}
          testID={`${testID}-crescent`}
        />
      ) : null}
    </G>
  );
}
