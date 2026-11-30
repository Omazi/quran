import { useRef } from 'react';
import {
  useLongPressGesture,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';

import { noteGestureStart } from '@/features/diagnostics';

import { GARDEN_3D } from './config';
import type { OrbitController } from './orbit-controller';

/**
 * The gestures of the 3D garden (gestures.md › Standard gestures; gestures skill), handed to the
 * camera's controller:
 *
 * - a drag turns the garden, its rim under the finger, and tilts it within limits. It starts
 *   only once the finger has moved sideways, so that the page still scrolls vertically;
 * - a pinch zooms around the point between the fingers;
 * - a double tap zooms in, or goes back to the default view if it has moved;
 * - any touch stops a garden that is still turning (interruptible).
 *
 * The callbacks run on the JavaScript thread, where three.js draws: a move draws a frame at once,
 * without a React render (gestures skill: "No React state per move event").
 */
/**
 * Holding the home garden (v3, « Contempler »): the finger rests, then the garden is contemplated.
 * `onPressIn` when the finger lands (the interface starts to fade, so one learns to hold),
 * `onHold` once held long enough without moving, `onRelease` when the finger leaves (held or not).
 */
export interface GardenHold {
  /** Where the finger landed, in points from the garden view's top left (the ring of 4.13). */
  readonly onPressIn: (point: { readonly x: number; readonly y: number }) => void;
  readonly onHold: () => void;
  readonly onRelease: () => void;
}

/**
 * Pulling the contemplated garden down to leave it (rapport ui-complet 4.17; gestures skill:
 * the surface tracks the finger 1:1, the release decides with distance and speed). While
 * `isActive()` (the garden is contemplated), a drag that starts downward more than sideways is a
 * pull, not a turn: `onMove` with the distance down, `onEnd` with it and the speed down.
 */
export interface GardenPull {
  readonly isActive: () => boolean;
  readonly onMove: (down: number) => void;
  readonly onEnd: (down: number, speedDown: number, isCanceled: boolean) => void;
}

/**
 * Hold gestures (gestures skill, "Hold gestures are asymmetric"; gestures.md › Standard gestures:
 * touch and hold reveals more): 520 ms, as the maquette; a finger that moves more than 10 points
 * is turning the garden, not holding it.
 */
export const GARDEN_HOLD = { minDurationMs: 520, maxDistance: 10 } as const;

export function useGardenGestures(
  controller: OrbitController,
  isEnabled: boolean,
  testID: string,
  /** Full screen, nothing scrolls under the garden: a vertical drag tilts it at once. */
  ownsVerticalDrag = false,
  hold?: GardenHold,
  pull?: GardenPull,
) {
  // What the drag under way is: decided on its first move, while the garden is contemplated.
  const dragKind = useRef<'turn' | 'pull' | 'undecided'>('turn');
  const pan = usePanGesture({
    testID: `${testID}-pan`,
    runOnJS: true,
    enabled: isEnabled,
    maxPointers: 1,
    minDistance: ownsVerticalDrag ? GARDEN_3D.dragActivation : undefined,
    activeOffsetX: ownsVerticalDrag
      ? undefined
      : [-GARDEN_3D.dragActivation, GARDEN_3D.dragActivation],
    failOffsetY: ownsVerticalDrag
      ? undefined
      : [-GARDEN_3D.dragActivation, GARDEN_3D.dragActivation],
    onBegin: () => {
      noteGestureStart('garden-pan');
      controller.fingerDown();
    },
    onActivate: () => {
      if (pull?.isActive() === true) {
        dragKind.current = 'undecided';
        return;
      }
      dragKind.current = 'turn';
      controller.dragStart();
    },
    onUpdate: (event) => {
      if (dragKind.current === 'undecided') {
        dragKind.current = event.translationY > Math.abs(event.translationX) ? 'pull' : 'turn';
        if (dragKind.current === 'turn') controller.dragStart();
      }
      if (dragKind.current === 'pull') pull?.onMove(Math.max(0, event.translationY));
      else controller.dragMove(event.translationX, event.translationY);
    },
    onDeactivate: (event) => {
      if (dragKind.current === 'pull') {
        pull?.onEnd(Math.max(0, event.translationY), event.velocityY, event.canceled);
      } else if (dragKind.current === 'turn') {
        controller.dragEnd(event.velocityX, event.canceled);
      }
      dragKind.current = 'turn';
    },
  });

  const pinch = usePinchGesture({
    testID: `${testID}-pinch`,
    runOnJS: true,
    enabled: isEnabled,
    onBegin: () => {
      noteGestureStart('garden-pinch');
      controller.fingerDown();
    },
    onActivate: (event) => controller.pinchStart({ x: event.focalX, y: event.focalY }),
    onUpdate: (event) => controller.pinchMove(event.scale, { x: event.focalX, y: event.focalY }),
    onDeactivate: () => controller.pinchEnd(),
  });

  const doubleTap = useTapGesture({
    testID: `${testID}-double-tap`,
    runOnJS: true,
    enabled: isEnabled,
    numberOfTaps: 2,
    onDeactivate: (event) => {
      if (!event.canceled) controller.doubleTap({ x: event.x, y: event.y });
    },
  });

  const longPress = useLongPressGesture({
    testID: `${testID}-hold`,
    runOnJS: true,
    enabled: isEnabled && hold !== undefined,
    minDuration: GARDEN_HOLD.minDurationMs,
    maxDistance: GARDEN_HOLD.maxDistance,
    onBegin: (event) => hold?.onPressIn({ x: event.x, y: event.y }),
    onActivate: () => hold?.onHold(),
    onFinalize: () => hold?.onRelease(),
  });

  return useSimultaneousGestures(pan, pinch, doubleTap, longPress);
}
