import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';

import { useGenderedTranslation } from '@/features/gender';
import { AppText, layout, spacing, stateOpacity } from '@/ui';

import { READER_CONFIG } from './config';
import { ReaderGlass } from './reader-glass';

export interface VerseNumberBubbleProps {
  /** The middle of the line the lit gold number is on, from the top of the page section. */
  readonly y: number;
  readonly isMotionReduced: boolean;
  /** A touch on the bubble: it goes, and never comes again. */
  readonly onDismiss: () => void;
  /** Said once it is really drawn: only then is the teaching spent. */
  readonly onShown: () => void;
}

/**
 * « Touche le numéro d'un verset pour le comprendre. » (D146, validated mockup `lecteur-v2`,
 * planche 3 A; the owner's words of 11 December 2026). The first time only, after a page has been
 * read: the gold number of a verse lights with the light of the recitation and this bubble names
 * what it does. It leaves by itself after six seconds (`useReaderDiscoveries`), once, never
 * twice.
 *
 * An annotation-style tip, because it points at one thing on the page (offering-help.md ›
 * Creating tips: short, said once, only for someone who has not used the feature). It says the
 * gesture and what the gesture gives (ux-writing › PACE: the action and its outcome in one line),
 * in the reader's own glass, under the line that carries the number — never over the Quran's
 * words. The room around it lets touches through: only the bubble takes one, to close.
 *
 * For VoiceOver it is one button whose label is the sentence and whose hint says that it closes,
 * announced politely as it comes (voiceover.md › Navigation: inform of changes); with a screen
 * reader on it waits to be dismissed instead of leaving on its own (`useReaderDiscoveries`).
 */
export function VerseNumberBubble({
  y,
  isMotionReduced,
  onDismiss,
  onShown,
}: VerseNumberBubbleProps) {
  const { t } = useGenderedTranslation('reader');
  useEffect(onShown, [onShown]);
  const { bubbleFadeMs, bubbleReducedFadeMs } = READER_CONFIG.discoveries;
  const fade = isMotionReduced ? bubbleReducedFadeMs : bubbleFadeMs;
  const text = t('discover.verseNumber.text');
  return (
    <View
      style={[styles.room, { top: y + spacing.sm }]}
      pointerEvents="box-none"
      testID="reader-verse-bubble-room"
    >
      <Animated.View
        entering={FadeIn.duration(fade).reduceMotion(ReduceMotion.Never)}
        exiting={FadeOut.duration(fade).reduceMotion(ReduceMotion.Never)}
        style={styles.place}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={text}
          accessibilityHint={t('discover.verseNumber.hint')}
          accessibilityLiveRegion="polite"
          onPress={onDismiss}
          testID="reader-verse-bubble"
          style={({ pressed }) => [styles.press, pressed && { opacity: stateOpacity.pressed }]}
        >
          <ReaderGlass shape="card" style={styles.bubble}>
            <AppText variant="footnote" color="glassInk">
              {text}
            </AppText>
          </ReaderGlass>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Under the line of the number, at the start of the text, where no word of the Quran is hidden.
  room: { position: 'absolute', start: 0, end: 0, alignItems: 'flex-start' },
  place: { maxWidth: '80%' },
  press: { minHeight: layout.touchTarget },
  bubble: {
    minHeight: layout.touchTarget,
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
});
