import { memo, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { firstDropShapes as F, palette } from '@/ui/tokens';

import { DEFAULT_ORBIT, type FrameAnchor } from './camera-rig';
import { GARDEN_3D } from './config';
import { earthPlanLoops } from './earth-plan';
import { projectGardenPoint } from './project-point';

export interface EarthPlanPictureProps {
  /** The frame the still picture is laid in (`stageFrameFor`): the plan is projected with it. */
  frame: FrameAnchor;
  view: { readonly width: number; readonly height: number };
  /** Which loops are drawn (`earthPlanShown`, D111); all of them when not given. */
  shown?: readonly boolean[];
}

/**
 * The gold plan of day one over the still picture, until the 3D garden draws (rapport 4.5): the
 * same loops as the 3D strips (`earthPlanLoops`), projected with the camera at rest, so that the
 * plan does not jump when the 3D garden takes over. The introduction's strokes: a soft wide line
 * under a fine one. Decoration: hidden from VoiceOver, which reads the callout.
 */
export const EarthPlanPicture = memo(function EarthPlanPicture({
  frame,
  view,
  shown,
}: EarthPlanPictureProps) {
  const paths = useMemo(
    () =>
      earthPlanLoops().map((loop) =>
        loop
          .map(([x, z], k) => {
            const point = projectGardenPoint(DEFAULT_ORBIT, frame, view, [
              x,
              GARDEN_3D.earthPlan.height,
              z,
            ]);
            return `${k === 0 ? 'M' : 'L'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
          })
          .join('')
          .concat('Z'),
      ),
    [frame, view],
  );
  const gold = palette.planGold.light;
  return (
    <Svg
      width={view.width}
      height={view.height}
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      testID="garden-earth-plan"
    >
      {paths.map((d, index) =>
        shown !== undefined && shown[index] !== true
          ? null
          : [
              <Path
                key={`glow-${index}`}
                d={d}
                fill="none"
                stroke={gold}
                strokeOpacity={F.planGlowOpacity}
                strokeWidth={F.planGlowLine}
                strokeLinejoin="round"
              />,
              <Path
                key={`line-${index}`}
                d={d}
                fill="none"
                stroke={gold}
                strokeWidth={F.planLine}
                strokeLinejoin="round"
              />,
            ],
      )}
    </Svg>
  );
});
