import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Rect, Stop } from 'react-native-svg';

import { deepWaterScene } from '@/ui/listening-tokens';

/**
 * The deep water the app listens in (D89; award mockup `.deepbg` and `.caustic`): a radial light
 * high on the screen that deepens to the edges, and three soft patches of light on it. The same
 * water as the launch and the presentation's page 7, always dark. A picture under the content:
 * it lets touches through and screen readers never reach it.
 */
export function DeepWater({ width, height }: { width: number; height: number }) {
  const { stops, centre, radii, caustics } = deepWaterScene;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
      testID="deep-water"
    >
      <Svg width={width} height={height}>
        <Defs>
          <RadialGradient
            id="deep-water"
            cx={width * centre.x}
            cy={height * centre.y}
            r={Math.max(width * radii.x, height * radii.y)}
            rx={width * radii.x}
            ry={height * radii.y}
            gradientUnits="userSpaceOnUse"
          >
            {stops.map((stop) => (
              <Stop key={stop.offset} offset={stop.offset} stopColor={stop.color} />
            ))}
          </RadialGradient>
          {caustics.map((patch, index) => (
            <RadialGradient key={index} id={`caustic-${index}`}>
              <Stop offset={0} stopColor={patch.color} stopOpacity={patch.opacity} />
              <Stop offset={0.7} stopColor={patch.color} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill="url(#deep-water)" />
        {caustics.map((patch, index) => (
          <Ellipse
            key={index}
            cx={width * patch.x}
            cy={height * patch.y}
            rx={width * patch.rx}
            ry={height * patch.ry}
            fill={`url(#caustic-${index})`}
          />
        ))}
      </Svg>
    </View>
  );
}
