import { useEffect, useState } from 'react';
import { useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';

import type { Unsubscribe } from '@/domain/listening';
import { noteWorkletError } from '@/ui';

import { advance, createRosetteMotion, receiveLevel, type RosetteMotion } from './rosette-motion';

/**
 * The level of the voice as the deep-water rosette draws it, 0 to 1, on the UI thread (D89: « les
 * anneaux suivent le niveau du micro image par image, une seule valeur partagée »). The engine's
 * levels go into an inbox; each frame takes them and follows them as the listening rosette always
 * has (`receiveLevel`, `advance`: fast up, slowly down), without petals. Before the microphone is
 * open (`isLive` false) the level rests at 0.
 *
 * The frame callback catches its own errors (D71: an error on the UI thread must not close the app)
 * and reads nothing captured in a default parameter.
 */
export function useVoiceLevel(
  subscribeToLevel: (listener: (level: number) => void) => Unsubscribe,
  isLive: boolean,
): SharedValue<number> {
  const level = useSharedValue(0);
  const [initialMotion] = useState(createRosetteMotion);
  const motion = useSharedValue<RosetteMotion>(initialMotion);
  const inbox = useSharedValue<number[]>([]);
  const live = useSharedValue(isLive);
  useEffect(() => {
    live.set(isLive);
  }, [isLive, live]);

  useEffect(
    () =>
      subscribeToLevel((sample) => {
        inbox.modify((samples) => {
          'worklet';
          samples.push(sample);
          return samples;
        });
      }),
    [subscribeToLevel, inbox],
  );

  useFrameCallback((frame) => {
    'worklet';
    try {
      const samples = inbox.get();
      if (samples.length > 0) inbox.set([]);
      const isOpen = live.get();
      const seconds = (frame.timeSincePreviousFrame ?? 0) / 1000;
      motion.modify((state) => {
        'worklet';
        if (isOpen) for (const sample of samples) receiveLevel(state, sample, false);
        advance(state, seconds, false);
        return state;
      });
      level.set(motion.get().level);
    } catch (error) {
      noteWorkletError('voice level', error);
    }
  });

  return level;
}
