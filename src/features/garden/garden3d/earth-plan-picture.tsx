import { memo, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { palette } from '@/ui/tokens';

import { DEFAULT_ORBIT, type FrameAnchor } from './camera-rig';
import { GARDEN_3D } from './config';
import { earthPlanLoops, planHaloAt } from './earth-plan';
import { projectGardenPoint } from './project-point';

export interface EarthPlanPictureProps {
  /** The frame the still picture is laid in (`stageFrameFor`): the plan is projected with it. */
  frame: FrameAnchor;
  view: { readonly width: number; readonly height: number };
  /** Which loops are drawn (`earthPlanShown`, D111); all of them when not given. */
  shown?: readonly boolean[];
}

/** How many soft strokes draw the halo of the still picture's plan (D119). */
export const HALO_STROKES = 4;

/**
 * The halo's strokes for a picture at `perMetre` points per metre on the ground: from the
 * narrowest to the widest, each as wide as its share of the halo's reach on both sides. Laid one
 * over the other, they give at each distance from the line about the light of the 3D halo by day
 * (`planHaloAt` times its opacity), taken at the middle of each band.
 */
export function haloStrokesOf(perMetre: number): { width: number; opacity: number }[] {
  const { reach, opacity } = GARDEN_3D.earthPlan.halo;
  const bands = Array.from({ length: HALO_STROKES }, (_, k) => ({
    outer: (reach * (k + 1)) / HALO_STROKES,
    middle: (reach * (k + 0.5)) / HALO_STROKES,
  }));
  // From the widest in: the strokes over a band are those as wide as it or wider.
  const strokes: { width: number; opacity: number }[] = [];
  let through = 1;
  for (let k = bands.length - 1; k >= 0; k -= 1) {
    const band = bands[k];
    if (band === undefined) continue;
    const wanted = Math.min(0.99, opacity.day * planHaloAt(band.middle));
    const own = Math.max(0, 1 - (1 - wanted) / through);
    through *= 1 - own;
    strokes.unshift({ width: 2 * band.outer * perMetre, opacity: own });
  }
  return strokes;
}

/**
 * The gold plan of day one over the still picture, until the 3D garden draws (rapport 4.5): the
 * same loops as the 3D strips (`earthPlanLoops`), projected with the camera at rest, so that the
 * plan does not jump when the 3D garden takes over. Since D119 the same halo as the 3D plan: a
 * few soft strokes in the halo's gold, wider and fainter, under the fine line. Decoration:
 * hidden from VoiceOver, which reads the callout.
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
  // Points per metre on the ground, at the camera at rest: the halo and the line take the 3D
  // plan's widths in metres (D119).
  const perMetre = useMemo(() => {
    const origin = projectGardenPoint(DEFAULT_ORBIT, frame, view, [0, 0, 0]);
    const metre = projectGardenPoint(DEFAULT_ORBIT, frame, view, [1, 0, 0]);
    return Math.hypot(metre.x - origin.x, metre.y - origin.y);
  }, [frame, view]);
  const halo = useMemo(() => haloStrokesOf(perMetre), [perMetre]);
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
              ...[...halo]
                .reverse()
                .map((stroke, k) => (
                  <Path
                    key={`halo-${index}-${k}`}
                    d={d}
                    fill="none"
                    stroke={palette.goldLine.light}
                    strokeOpacity={stroke.opacity}
                    strokeWidth={stroke.width}
                    strokeLinejoin="round"
                  />
                )),
              <Path
                key={`line-${index}`}
                d={d}
                fill="none"
                stroke={gold}
                strokeWidth={GARDEN_3D.earthPlan.line * perMetre}
                strokeLinejoin="round"
              />,
            ],
      )}
    </Svg>
  );
});
