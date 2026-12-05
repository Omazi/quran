import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';

import { useGenderedTranslation } from '@/features/gender';
import { AppText, layout, readerShapes, spacing, stateOpacity } from '@/ui';

import { READER_CONFIG } from './config';
import { ReaderGlass } from './reader-glass';

export interface VoiceBubbleProps {
  /** Points from the bottom of the screen: just above the bottom bar, whose « Réciter » it names. */
  readonly bottom: number;
  readonly isMotionReduced: boolean;
  /** A touch anywhere on the bubble: it closes and does not come back. */
  readonly onDismiss: () => void;
}

/**
 * The bubble on « Réciter » (D114; mockup `decouverte-voix`), after the first page counted: « Lis à
 * voix haute, l'appli te suit. » and the first sentence of what the voice does. An annotation-style
 * tip, since it points to a control (offering-help.md › Creating tips: short, said once, only for
 * someone who has not used the feature), in the reader's glass, above the bar and at its end where
 * « Réciter » stands. The glass is a card, not a capsule, because it holds two lines.
 *
 * It must not hinder reading: the room around it lets touches through (`box-none`), only the bubble
 * takes one, to close. For VoiceOver it is one button whose label is both sentences and whose hint
 * says that it closes (voiceover.md › Navigation: inform of changes; the bubble is also announced
 * as it comes, as a polite live region). It fades in and out, gentler with Reduce Motion rather
 * than none (animate skill › 7).
 */
export function VoiceBubble({ bottom, isMotionReduced, onDismiss }: VoiceBubbleProps) {
  const { t } = useGenderedTranslation('reader');
  const { bubbleFadeMs, bubbleReducedFadeMs } = READER_CONFIG.discoveries;
  const title = t('discover.voice.title');
  const text = t('discover.voice.text');
  const fade = isMotionReduced ? bubbleReducedFadeMs : bubbleFadeMs;
  return (
    <View
      style={[styles.room, { bottom }]}
      pointerEvents="box-none"
      testID="reader-voice-bubble-room"
    >
      <Animated.View
        entering={FadeIn.duration(fade).reduceMotion(ReduceMotion.Never)}
        exiting={FadeOut.duration(fade).reduceMotion(ReduceMotion.Never)}
        style={styles.place}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${title} ${text}`}
          accessibilityHint={t('discover.voice.hint')}
          accessibilityLiveRegion="polite"
          onPress={onDismiss}
          testID="reader-voice-bubble"
          style={({ pressed }) => [styles.press, pressed && { opacity: stateOpacity.pressed }]}
        >
          <ReaderGlass shape="card" style={styles.bubble}>
            <AppText variant="subhead" emphasized color="glassInk">
              {title}
            </AppText>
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
  // The bottom bar's width, so the bubble stands over the end of the bar, where « Réciter » is.
  room: {
    position: 'absolute',
    start: readerShapes.glassSideInset,
    end: readerShapes.glassSideInset,
    alignItems: 'flex-end',
  },
  place: { maxWidth: '86%' },
  press: { minHeight: layout.touchTarget },
  bubble: {
    minHeight: layout.touchTarget,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    rowGap: spacing.xs,
  },
});
