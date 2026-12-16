import { useEffect, useMemo } from 'react';

import type { GardenState } from '@/domain/garden';
import {
  launchLanding,
  publishLaunchLanding,
  type LaunchLanding,
} from '@/features/launch/launch-session';

import type { GardenArt } from '../garden-art';
import { GardenScene, type GardenSceneTint } from '../garden-scene';
import { SkyLights } from '../sky/sky-lights';
import { mixHex, type SkyState } from '../sky/sky-state';
import type { StageFrame } from './camera-rig';
import { bedSceneOf } from './ground-bed';
import { lakeLookOf, type GroundKind } from './lake-look';
import { landingPoints } from './launch-landing';
import type { Rect } from './stage-frame';

export interface LaunchLandingSource {
  /** Whether this garden is the screen at rest the entrance lands on (the home garden). */
  readonly isLanding: boolean;
  readonly state: GardenState;
  readonly art: GardenArt;
  /** The cast on the still picture (a level's, or the night's). */
  readonly tint: GardenSceneTint | null;
  readonly label: string | undefined;
  readonly sky: SkyState | null;
  readonly ground: GroundKind | 'none';
  /** Where the screen draws the sun or the moon, in points of the window. */
  readonly skyBody: { readonly x: number; readonly y: number } | null | undefined;
  readonly focusTitle: (() => void) | undefined;
  /** The garden's frame at rest, its still picture's box in the view, and the view. */
  readonly stage: { readonly frame: StageFrame; readonly picture: Rect } | null;
  readonly view: { readonly width: number; readonly height: number } | null;
  /** The view's top left in the window; null until measured. */
  readonly offset: { readonly x: number; readonly y: number } | null;
  /** The room the layout leaves the garden has been measured: the garden rests where it stays. */
  readonly isRoomMeasured: boolean;
}

/**
 * The home garden tells the entrance « On descend dans le jardin » where it rests (D149,
 * `publishLaunchLanding`): its still picture and its box, the basin, the canals, the horizon, its
 * sky and its ground, all in points of the window. Said once the room is measured (the garden at
 * rest is where it stays); taken back when the garden goes, if it is still its own.
 */
export function useLaunchLanding(source: LaunchLandingSource): void {
  const { isLanding, state, art, tint, label, sky, ground, skyBody, focusTitle } = source;
  const { stage, view, offset, isRoomMeasured } = source;
  const landing = useMemo<LaunchLanding | null>(() => {
    if (!isLanding || sky === null || stage === null || view === null || offset === null) {
      return null;
    }
    if (!isRoomMeasured) return null;
    const points = landingPoints(stage.frame, view, offset);
    // The lake's bed when the water is not there (D165): the very bed the home lays at rest.
    const look =
      ground === 'bare' || ground === 'dry'
        ? (() => {
            const bed = bedSceneOf({
              kind: ground,
              sky,
              frame: stage.frame,
              view,
              bodyX: skyBody?.x ?? view.width,
            });
            return {
              far: bed.look.far,
              near: bed.look.near,
              isWater: false,
              bed,
              frame: stage.frame,
            };
          })()
        : (() => {
            const lake = lakeLookOf(sky);
            return { far: lake.far, near: lake.near, isWater: true };
          })();
    const body = skyBody ?? null;
    return {
      picture: () => (
        <GardenScene
          state={state}
          size="fill"
          anchor="center"
          art={art}
          tint={tint}
          label={label}
        />
      ),
      pictureRect: {
        x: offset.x + stage.picture.left,
        y: offset.y + stage.picture.top,
        width: stage.picture.width,
        height: stage.picture.height,
      },
      basin: points.basin,
      canals: ground === 'bare' ? [] : points.canals,
      horizonY: points.horizonY,
      sky: { top: sky.top, mid: sky.mid, low: sky.low, bottom: mixHex(sky.low, sky.mid, 0.25) },
      ground: look,
      night: sky.night,
      lights: body === null ? undefined : () => <SkyLights sky={sky} centre={body} />,
      focusTitle,
    };
  }, [
    isLanding,
    state,
    art,
    tint,
    label,
    sky,
    ground,
    skyBody,
    focusTitle,
    stage,
    view,
    offset,
    isRoomMeasured,
  ]);

  useEffect(() => {
    if (landing === null) return undefined;
    publishLaunchLanding(landing);
    return () => {
      if (launchLanding() === landing) publishLaunchLanding(null);
    };
  }, [landing]);
}
