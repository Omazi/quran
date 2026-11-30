import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { ListeningPhase, Unsubscribe } from '@/domain/listening';
import { playHaptic } from '@/features/feedback';
import { useGenderedTranslation } from '@/features/gender';
import { ActionButton, AppText, layout, Screen, spacing } from '@/ui';

import { HEARD_WORDS, LISTENING_LAYOUT } from '../config';
import { beatHaptic, type Beat } from '../rosette/heartbeat';
import { Rosette } from '../rosette/rosette';

/** Each beat felt in the hand. While the microphone is open iOS mutes haptics (suppression.ts). */
const onBeat = (beat: Beat) => playHaptic(beatHaptic(beat));

/** What the screen says: `preparing` before the microphone is open (the model loading). */
export type ListeningViewPhase = 'preparing' | ListeningPhase;

export interface ListeningViewProps {
  readonly subscribeToLevel: (listener: (level: number) => void) => Unsubscribe;
  readonly phase: ListeningViewPhase;
  /** The words heard so far, final and not final yet, shown faintly under the title. */
  readonly heardWords: readonly string[];
  /** The recognition hesitates and keeps listening: a calm line asks to keep reciting (D55). */
  readonly keepReciting: boolean;
  readonly onStop: () => void;
  readonly reducedMotion: boolean;
}

const TITLE_KEY: Readonly<Record<ListeningViewPhase, string>> = {
  preparing: 'listening.preparing',
  listening: 'listening.title',
  hearing: 'listening.hearing',
  searching: 'listening.searching',
};

/**
 * "Listening" (validated, D27 and D29): the whole screen listens. The rosette in the upper part,
 * the title below it, one button at the bottom. On the paper of the mushaf, light or dark as the
 * phone is (deviation 27).
 *
 * So the person always knows the phone hears them (owner, after the first test on an iPhone,
 * deviation 123): the rosette is dim until the microphone is open, then swells with the voice;
 * the title says what happens ("J'écoute…", "Je t'entends", "Je cherche le passage…"); the words
 * heard appear under it, faint, as they come.
 *
 * While it listens the rosette beats like a heart, "boum-boum… ta" (owner, 27 November 2026;
 * maquette-wow MOTION-SPEC.md §1): two close beats, a rest, a punch and a ripple per beat.
 *
 * When the recognition hesitates (D55), one calm line under the title asks to keep reciting, in
 * the secondary ink of the words heard, and fades in as they do (none with Reduce Motion).
 */
export function ListeningView({
  subscribeToLevel,
  phase,
  heardWords,
  keepReciting,
  onStop,
  reducedMotion,
}: ListeningViewProps) {
  // Gendered where a language needs it: « واصل » / « واصلي » (D55).
  const { t } = useGenderedTranslation('listening');
  // The screen fills the window: its size is known before the first layout, so the first frame
  // is already drawn. The layout then gives the exact size.
  const window = useWindowDimensions();
  const [measured, setMeasured] = useState<{ width: number; height: number } | null>(null);
  const size = measured ?? window;
  const onLayout = ({ nativeEvent }: LayoutChangeEvent) =>
    setMeasured({ width: nativeEvent.layout.width, height: nativeEvent.layout.height });
  const shownWords = heardWords.slice(-HEARD_WORDS.shown).join(' ');

  return (
    // The prototype measures the drawing on the whole screen, safe areas included: no edge here,
    // the button alone keeps clear of the home indicator.
    <Screen background="paper" edges={[]} testID="listening">
      <View style={styles.stage} onLayout={onLayout}>
        <Rosette
          width={size.width}
          height={size.height}
          subscribeToLevel={subscribeToLevel}
          reducedMotion={reducedMotion}
          isLive={phase !== 'preparing'}
          heartbeat
          onBeat={onBeat}
          testID="rosette"
        />
        <View style={[styles.title, { top: size.height * LISTENING_LAYOUT.titleTop }]}>
          <AppText variant="displayTitle" color="ink" align="center" testID="listening-title">
            {t(TITLE_KEY[phase])}
          </AppText>
          {keepReciting ? (
            <Animated.View
              entering={reducedMotion ? undefined : FadeIn.duration(HEARD_WORDS.fadeInMs)}
            >
              <AppText
                variant="body"
                color="inkSecondary"
                align="center"
                testID="listening-keep-reciting"
              >
                {t('listening.keepReciting')}
              </AppText>
            </Animated.View>
          ) : null}
          {shownWords === '' ? null : (
            // A new line of words fades in; the previous one is replaced, not moved.
            <Animated.View key={shownWords} entering={FadeIn.duration(HEARD_WORDS.fadeInMs)}>
              <AppText
                variant="body"
                color="inkSecondary"
                align="center"
                numberOfLines={2}
                accessibilityLanguage="ar"
                style={styles.heard}
                testID="listening-heard"
              >
                {shownWords}
              </AppText>
            </Animated.View>
          )}
        </View>
        {/* The bottom inset (34 points on an iPhone without a home button, where the prototype
            puts the button), or a margin where there is none. */}
        <SafeAreaView edges={{ bottom: 'maximum' }} style={styles.action}>
          {/* The app's own capsule, as every button the owner presses without fail: the system
              button in its SwiftUI host did not answer the finger on the iPhone (D87). */}
          <ActionButton
            label={t('listening.stop')}
            variant="outline"
            onPress={onStop}
            testID="listening-stop"
          />
        </SafeAreaView>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1 },
  title: {
    position: 'absolute',
    start: layout.screenMargin,
    end: layout.screenMargin,
    rowGap: spacing.sm,
  },
  heard: { writingDirection: 'rtl', opacity: 0.8 },
  action: {
    position: 'absolute',
    bottom: 0,
    start: 0,
    end: 0,
    alignItems: 'center',
    paddingHorizontal: layout.screenMargin,
    paddingBottom: spacing.md,
  },
});
