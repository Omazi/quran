import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { AppText, firstDayShapes as S, layout, spacing, stateOpacity, useColors } from '@/ui';

import { FIRST_DAY_MOTION } from './config';
import type { StoryLine, StoryScene } from './story';
import { TimeThread, type TimeThreadProps } from './time-thread';

/** The hizb the finger is on, kept outside React's renders: only the line above the title reads it. */
export interface LiveHizb {
  readonly get: () => number | null;
  readonly set: (hizb: number | null) => void;
  readonly subscribe: (listener: () => void) => () => void;
}

export function createLiveHizb(): LiveHizb {
  let value: number | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (next) => {
      if (next === value) return;
      value = next;
      for (const listener of listeners) listener();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/**
 * The line above the title, where the home writes the date (D150, the mockup's kicker): « Jour 1 »,
 * the hizb the finger is on, or the days without reading in the thirst's ink (rendu 4.7).
 */
export function StoryLineText({ line, live }: { line: StoryLine; live: LiveHizb }) {
  const { t } = useTranslation('onboarding');
  const liveHizb = useSyncExternalStore(live.subscribe, live.get, live.get);
  const text =
    liveHizb !== null
      ? t('captions.hizb', { hizb: liveHizb })
      : line.kind === 'day'
        ? t('firstDay.day')
        : line.kind === 'hizb'
          ? t('captions.hizb', { hizb: line.hizb })
          : t('captions.drought', { count: line.days });
  const isDrought = liveHizb === null && line.kind === 'drought';
  return (
    <AppText
      variant="subhead"
      emphasized
      color={isDrought ? 'thirst' : 'heading'}
      testID="first-day-line"
    >
      {text}
    </AppText>
  );
}

/**
 * « Passer », at the end of the line where the home has its streak: always there until the goal,
 * where it leads (D150; onboarding.md › Best practices: optional; D113's rule kept: no garden is
 * made without a pace, so it skips to the goal, never out of the introduction). A plain text
 * button in the title's ink (buttons.md › Style: a borderless button for a secondary action), its
 * touch 44 points high (accessibility.md › Buttons and controls).
 */
export function SkipButton({ onSkip }: { onSkip: () => void }) {
  const { t } = useTranslation('onboarding');
  return (
    <Pressable
      onPress={onSkip}
      accessibilityRole="button"
      accessibilityLabel={t('firstDay.skip')}
      accessibilityHint={t('firstDay.skipHint')}
      hitSlop={spacing.sm}
      style={({ pressed }) => [styles.skip, pressed ? styles.pressed : null]}
      testID="first-day-skip"
    >
      <AppText variant="subhead" emphasized color="heading">
        {t('firstDay.skip')}
      </AppText>
    </Pressable>
  );
}

export interface StoryFootProps extends Omit<TimeThreadProps, 'shape'> {
  readonly scene: StoryScene;
  readonly onTouchEarth: () => void;
  readonly isMotionReduced: boolean;
}

/**
 * The foot of the home during the story, where the day's panel is (the mockup: the gesture of the
 * moment takes the button's place): the instruction of the moment, then the thread of water.
 * « Touche la terre. » is also a button, for VoiceOver and for whoever cannot reach the garden.
 */
export function StoryFoot({ scene, onTouchEarth, isMotionReduced, ...thread }: StoryFootProps) {
  const { t } = useTranslation('onboarding');
  const colors = useColors();
  const fade = isMotionReduced ? FIRST_DAY_MOTION.reducedFadeMs : FIRST_DAY_MOTION.wordsMs;
  return (
    <View style={styles.foot}>
      <View style={styles.hintRoom}>
        {scene.hint === 'touchEarth' ? (
          <Animated.View
            key="earth"
            entering={FadeIn.duration(fade)}
            exiting={FadeOut.duration(fade)}
          >
            <Pressable
              onPress={onTouchEarth}
              accessibilityRole="button"
              accessibilityLabel={t('firstDay.touchEarth')}
              style={styles.hint}
              testID="first-day-touch-earth"
            >
              <View style={[styles.dot, { backgroundColor: colors.goldLight }]} />
              <AppText variant="subhead" emphasized color="heading">
                {t('firstDay.touchEarth')}
              </AppText>
            </Pressable>
          </Animated.View>
        ) : scene.hint === 'holdThread' ? (
          <Animated.View
            key="thread"
            entering={FadeIn.duration(fade)}
            exiting={FadeOut.duration(fade)}
            style={styles.hint}
          >
            {/* VoiceOver hears it as the thread's own hint. */}
            <AppText
              variant="subhead"
              emphasized
              color="heading"
              accessibilityElementsHidden
              importantForAccessibility="no"
              testID="first-day-hold-thread"
            >
              {t('firstDay.holdThread')}
            </AppText>
          </Animated.View>
        ) : null}
      </View>
      {scene.thread === 'none' ? null : <TimeThread shape={scene.thread} {...thread} />}
    </View>
  );
}

const styles = StyleSheet.create({
  skip: {
    minHeight: layout.touchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  pressed: { opacity: stateOpacity.pressed },
  foot: { paddingHorizontal: layout.screenMargin, paddingBottom: spacing.md },
  hintRoom: { minHeight: layout.touchTarget, justifyContent: 'center', alignItems: 'center' },
  hint: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: spacing.sm,
    minHeight: layout.touchTarget,
  },
  dot: { width: S.hintDot, height: S.hintDot, borderRadius: S.hintDot / 2 },
});
