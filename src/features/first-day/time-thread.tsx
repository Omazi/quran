import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  StyleSheet,
  View,
  type AccessibilityActionEvent,
  type LayoutChangeEvent,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { AppText, firstDayShapes as S, getWritingDirection, layout, useColors } from '@/ui';

import { FIRST_DAY_MOTION } from './config';
import { hizbAtShare, shareOfHizb } from './story';
import { knobShift, threadShareAt } from './thread-geometry';

export interface TimeThreadProps {
  /** `line`: the plain thread of water (the earth, the water); `knob`: the thread of time. */
  shape: 'line' | 'knob';
  /** The hizb the thread rests on (the finger's, once lifted). */
  hizb: number;
  /** The finger came down on the thread, at this hizb. */
  onHold: (hizb: number) => void;
  /** The finger moved to another hizb (on the JavaScript thread, once per hizb). */
  onMove: (hizb: number) => void;
  /** The finger left the thread. */
  onRelease: () => void;
  /** VoiceOver's « Continuer »: the goal follows. */
  onContinue: () => void;
}

/**
 * The thread of time (D150, the mockup's 4th to 6th screens): the line of water at the foot of the
 * home becomes a slider of the hizb, 1 at its leading end, 60 at its trailing end (sliders.md ›
 * Best practices: minimum on the leading side; in Arabic it runs from the right), labelled at its
 * two ends and its middle (› macOS: label the minimum and maximum, periodic labels give context).
 *
 * While the finger is down the knob is the finger (gestures skill › Track phase: 1:1, on the UI
 * thread, no React render per move); the garden is told once per hizb. A touch away from the knob
 * takes it there; a touch on it keeps where it was grabbed (apple-design § 2). Lifted, it stays
 * where it is: time goes on without reading (the story dries the garden).
 *
 * VoiceOver: one adjustable element, « Le fil du temps, Hizb 40 », swiped up or down by five hizb
 * (each step counts as a finger lifted after a moment), with « Continuer » as an action
 * (gestures.md › Give people more than one way to interact). Touch Control users can tap.
 */
export function TimeThread({
  shape,
  hizb,
  onHold,
  onMove,
  onRelease,
  onContinue,
}: TimeThreadProps) {
  const { t } = useTranslation(['onboarding', 'common']);
  const colors = useColors();
  const isRightToLeft = getWritingDirection() === 'rtl';
  const [width, setWidth] = useState(0);
  const share = useSharedValue(shareOfHizb(hizb));
  const shown = useSharedValue(hizb);
  const grabOffset = useSharedValue(0);
  const isKnob = shape === 'knob';

  // Lifted (or moved by VoiceOver), the knob rests on the story's hizb.
  useEffect(() => {
    share.set(shareOfHizb(hizb));
    shown.set(hizb);
  }, [hizb, share, shown]);

  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);

  const pan = Gesture.Pan()
    .enabled(isKnob && width > 0)
    .minDistance(0)
    .maxPointers(1)
    .shouldCancelWhenOutside(false)
    .onBegin((event) => {
      const touched = threadShareAt(event.x, width, isRightToLeft);
      const now = share.get();
      const nearKnob = Math.abs(touched - now) * width <= S.knob;
      grabOffset.set(nearKnob ? now - touched : 0);
      const next = Math.min(1, Math.max(0, touched + grabOffset.get()));
      share.set(next);
      const reached = hizbAtShare(next);
      shown.set(reached);
      runOnJS(onHold)(reached);
    })
    .onUpdate((event) => {
      const touched = threadShareAt(event.x, width, isRightToLeft);
      const next = Math.min(1, Math.max(0, touched + grabOffset.get()));
      share.set(next);
      const reached = hizbAtShare(next);
      if (reached !== shown.get()) {
        shown.set(reached);
        runOnJS(onMove)(reached);
      }
    })
    .onFinalize(() => {
      runOnJS(onRelease)();
    });

  const fillStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: Math.max(share.get(), 0.0001) }],
  }));
  // Laid at its start edge and moved towards the trailing end: in Arabic, to the left (D152).
  const knobStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: knobShift(share.get(), width, isRightToLeft) }],
  }));

  // VoiceOver's steps: each is a finger that comes down, moves, and leaves after a moment.
  const lift = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (lift.current !== null) clearTimeout(lift.current);
    },
    [],
  );
  const onAction = (event: AccessibilityActionEvent) => {
    const name = event.nativeEvent.actionName;
    if (name === 'continue') {
      onContinue();
      return;
    }
    const step = name === 'increment' ? S.adjustStep : -S.adjustStep;
    const next = Math.min(60, Math.max(1, (hizb === 1 && step > 0 ? 0 : hizb) + step));
    onHold(next);
    if (lift.current !== null) clearTimeout(lift.current);
    lift.current = setTimeout(() => {
      lift.current = null;
      onRelease();
    }, FIRST_DAY_MOTION.adjustLiftMs);
  };

  const origin = isRightToLeft ? 'right' : 'left';
  const marks = [1, 30, 60];
  return (
    <View
      accessible={isKnob}
      accessibilityElementsHidden={!isKnob}
      importantForAccessibility={isKnob ? 'yes' : 'no-hide-descendants'}
      accessibilityRole="adjustable"
      accessibilityLabel={t('firstDay.thread')}
      accessibilityValue={{ text: t('captions.hizb', { hizb }) }}
      accessibilityHint={t('firstDay.threadHint')}
      accessibilityActions={[
        { name: 'increment' },
        { name: 'decrement' },
        { name: 'continue', label: t('common:actions.continue') },
      ]}
      onAccessibilityAction={onAction}
      testID="first-day-thread"
    >
      <GestureHandlerRootView>
        <GestureDetector gesture={pan}>
          <View style={styles.touch} onLayout={onLayout} testID="first-day-thread-touch">
            <View style={[styles.track, { backgroundColor: colors.waterTrack }]}>
              <Animated.View
                style={[
                  styles.fill,
                  { backgroundColor: colors.waterFill, transformOrigin: origin },
                  fillStyle,
                ]}
              />
              {isKnob
                ? S.notches.map((at) => (
                    <View
                      key={at}
                      style={[
                        styles.notch,
                        {
                          start: at * width - S.notchWidth / 2,
                          backgroundColor: colors.threadNotch,
                        },
                      ]}
                    />
                  ))
                : null}
            </View>
            {isKnob && width > 0 ? (
              <Animated.View
                style={[styles.knob, { backgroundColor: colors.waterGlow }, knobStyle]}
                testID="first-day-knob"
              >
                <View style={[styles.knobFace, { backgroundColor: colors.onAction }]} />
              </Animated.View>
            ) : null}
          </View>
        </GestureDetector>
      </GestureHandlerRootView>
      {isKnob ? (
        <View style={styles.marks}>
          {marks.map((mark) => (
            <AppText key={mark} variant="caption" emphasized color="heading">
              {t('captions.hizb', { hizb: mark })}
            </AppText>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  touch: { height: layout.touchTarget, justifyContent: 'center' },
  track: {
    height: S.threadHeight,
    borderRadius: S.threadHeight / 2,
    overflow: 'visible',
  },
  fill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
    borderRadius: S.threadHeight / 2,
  },
  notch: {
    position: 'absolute',
    top: (S.threadHeight - S.notchHeight) / 2,
    width: S.notchWidth,
    height: S.notchHeight,
    borderRadius: S.notchWidth / 2,
  },
  // The knob, white, in a ring of the water's light (the mockup's knob and its glow).
  // From its start edge: `left` would be swapped to the right edge in Arabic (D152).
  knob: {
    position: 'absolute',
    start: 0,
    top: (layout.touchTarget - S.knob) / 2 - S.knobRing,
    width: S.knob + 2 * S.knobRing,
    height: S.knob + 2 * S.knobRing,
    borderRadius: S.knob / 2 + S.knobRing,
    alignItems: 'center',
    justifyContent: 'center',
  },
  knobFace: { width: S.knob, height: S.knob, borderRadius: S.knob / 2 },
  marks: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -S.marksGap,
  },
});
