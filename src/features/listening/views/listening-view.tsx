import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import type { ListeningPhase, Unsubscribe } from '@/domain/listening';
import { useGenderedTranslation } from '@/features/gender';
import {
  ActionButton,
  AppText,
  motion,
  spacing,
  useColors,
  ProgressThread,
  type IconSymbol,
} from '@/ui';
import { quranTextStyles } from '@/ui/tokens';

import { DEEP_LISTENING, HEARD_WORDS } from '../config';
import { useVoiceLevel } from '../rosette/use-voice-level';
import { WaterRosette } from '../rosette/water-rosette';
import { useListenCountdown } from '../use-listen-countdown';
import { DeepStage, deepRosetteFrame, useStageSize } from './deep-stage';

const STOP: IconSymbol = { ios: 'stop.fill', android: 'stop' };
const DIM_CURVE = Easing.bezier(...motion.curves.out);
/** The words heard: what the engine wrote, not the Quran's text, in the Quran's font and gold. */
const HEARD = quranTextStyles.heardWords;

/** What the screen says: `preparing` before the microphone is open (the model loading). */
export type ListeningViewPhase = 'preparing' | ListeningPhase;

export interface ListeningViewProps {
  readonly subscribeToLevel: (listener: (level: number) => void) => Unsubscribe;
  readonly phase: ListeningViewPhase;
  /** The words heard so far, final and not final yet, shown in gold under the title. */
  readonly heardWords: readonly string[];
  /** The recognition hesitates and keeps listening: the title asks to keep reciting (D55). */
  readonly keepReciting: boolean;
  /** The engine's own limit for one listening, when known: « Encore 11 secondes » (D89). */
  readonly listenLimitMs?: number;
  readonly onStop: () => void;
  readonly onClose: () => void;
  readonly reducedMotion: boolean;
}

const TITLE_KEY: Readonly<Record<ListeningViewPhase, string>> = {
  preparing: 'listening.preparing',
  listening: 'listening.title',
  hearing: 'listening.hearing',
  searching: 'listening.searching',
};

/**
 * « J'écoute… » on the deep water (D89; award mockup, « La rosace écoute, puis trouve »). The
 * rosette, 250 points wide, in the upper part; its rings open with the voice, frame by frame (one
 * shared level). Under it the title says what happens, and the words heard are written in gold,
 * as they come. At the bottom, the time left over a thread of water, then « Arrêter ».
 *
 * - Before the microphone is open (the model loading) the rosette is dimmed and the title says
 *   « Un instant… »; it lights up when the phone listens (deviation 123: the person must see that
 *   the phone hears).
 * - When the recognition hesitates (D55), the title becomes « Continue à réciter… » (the mockup's
 *   `keepReciting` title), said once by VoiceOver (the screen announces it).
 * - Reduce Motion: the rings keep their size, only their light follows the voice; the words
 *   appear without a fade.
 * - « Arrêter » is the app's capsule, never the system's button in a SwiftUI host (D87).
 */
export function ListeningView({
  subscribeToLevel,
  phase,
  heardWords,
  keepReciting,
  listenLimitMs,
  onStop,
  onClose,
  reducedMotion,
}: ListeningViewProps) {
  // Gendered where a language needs it: « واصل » / « واصلي » (D55).
  const { t } = useGenderedTranslation('listening');
  const { size, onLayout } = useStageSize();
  const colors = useColors();
  const isLive = phase !== 'preparing';
  const level = useVoiceLevel(subscribeToLevel, isLive);
  const found = useSharedValue(0);
  const shownWords = heardWords.slice(-HEARD_WORDS.shown).join(' ');
  const countdown = useListenCountdown(listenLimitMs, isLive);
  // Once asked, it stays until this listening ends, so the title never flickers (D55).
  const title = keepReciting ? t('listening.keepReciting') : t(TITLE_KEY[phase]);

  // Dimmed until the microphone is open: a state change, an opacity (also with Reduce Motion).
  const light = useSharedValue(isLive ? 1 : DEEP_LISTENING.preparingOpacity);
  useEffect(() => {
    light.set(
      withTiming(isLive ? 1 : DEEP_LISTENING.preparingOpacity, {
        duration: DEEP_LISTENING.dimFadeMs,
        easing: DIM_CURVE,
      }),
    );
  }, [isLive, light]);
  const lightStyle = useAnimatedStyle(() => ({ opacity: light.get() }));

  return (
    <DeepStage
      title={t('found.screenTitle')}
      closeLabel={t('actions.close')}
      onClose={onClose}
      size={size}
      onLayout={onLayout}
      testID="listening"
      rosette={
        <Animated.View style={lightStyle}>
          <WaterRosette
            starRadius={deepRosetteFrame(size.width, size.height).radius}
            level={level}
            found={found}
            reducedMotion={reducedMotion}
            testID="rosette"
          />
        </Animated.View>
      }
      foot={
        <>
          {countdown === null ? null : (
            <View style={styles.timer} testID="listening-countdown">
              <AppText variant="footnote" emphasized color="onDeep2">
                {t('listening.secondsLeft', { count: countdown.secondsLeft })}
              </AppText>
              <View style={styles.thread}>
                <ProgressThread
                  value={{ kind: 'continuous', progress: countdown.spent }}
                  weight="thin"
                  isGoldWhenComplete={false}
                  accessibilityLabel={t('listening.timeLabel')}
                  accessibilityValue={t('listening.secondsLeft', { count: countdown.secondsLeft })}
                />
              </View>
            </View>
          )}
          <ActionButton
            label={t('listening.stop')}
            symbol={STOP}
            variant="glassInk"
            onPress={onStop}
            testID="listening-stop"
          />
        </>
      }
    >
      <AppText
        variant="title1"
        color="onDeep"
        align="center"
        accessibilityRole="header"
        // Asked to keep reciting, the title is that line (D55).
        testID={keepReciting ? 'listening-keep-reciting' : 'listening-title'}
      >
        {title}
      </AppText>
      {shownWords === '' ? null : (
        // A new line of words fades in; the previous one is replaced, not moved.
        <Animated.View
          key={shownWords}
          entering={reducedMotion ? undefined : FadeIn.duration(HEARD_WORDS.fadeInMs)}
          style={styles.heard}
        >
          <Text
            accessibilityLanguage="ar"
            dynamicTypeRamp={HEARD.ramp}
            numberOfLines={2}
            style={[
              styles.heardText,
              {
                fontFamily: HEARD.fontFamily,
                fontSize: HEARD.fontSize,
                lineHeight: HEARD.lineHeight,
              },
              { color: colors.goldLight },
            ]}
            testID="listening-heard"
          >
            {shownWords}
          </Text>
        </Animated.View>
      )}
    </DeepStage>
  );
}

const styles = StyleSheet.create({
  heard: { marginTop: spacing.s2 },
  heardText: { writingDirection: 'rtl', textAlign: 'center' },
  timer: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: spacing.s3,
    marginHorizontal: spacing.xs,
    marginBottom: spacing.s3,
  },
  thread: { flex: 1 },
});
