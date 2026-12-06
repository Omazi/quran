import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';

import { useGenderedTranslation } from '@/features/gender';
import {
  AppText,
  glassVeilMinimum,
  layout,
  readerShapes,
  spacing,
  stateOpacity,
  useAppearance,
  useColorValues,
  useReducedTransparency,
} from '@/ui';

import { READER_CONFIG } from './config';
import { ReaderGlass } from './reader-glass';

export interface VoiceBubbleProps {
  /** Points from the bottom of the screen: just above the bottom bar, whose « Réciter » it names. */
  readonly bottom: number;
  readonly isMotionReduced: boolean;
  /** A touch anywhere on the bubble: it closes and does not come back. */
  readonly onDismiss: () => void;
  /**
   * How far the middle of « Réciter » is from the trailing edge of the bar, as the bar measured
   * it: where the bubble's point aims. Until then, the middle of a symbol-only « Réciter ».
   */
  readonly pointerFromEnd?: number;
}

const { width: POINTER_WIDTH, height: POINTER_HEIGHT } = READER_CONFIG.discoveries.bubblePointer;
const DEFAULT_POINTER_FROM_END = readerShapes.glassBarPadding + readerShapes.glassBarButton / 2;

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
 *
 * A point under it aims at the middle of « Réciter », on the trailing side, so on the left in
 * Arabic (mockup `decouverte-voix`, `.tip::after`; popovers.md › Position popovers appropriately:
 * the arrow points as directly as possible to the element; D120).
 */
export function VoiceBubble({
  bottom,
  isMotionReduced,
  onDismiss,
  pointerFromEnd = DEFAULT_POINTER_FROM_END,
}: VoiceBubbleProps) {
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
          <BubblePointer fromEnd={pointerFromEnd} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

/**
 * The point, a triangle in the bubble's own tint drawn under it, not over it: a second glass would
 * show its rim and double the tint where the two meet (liquid-glass.md › Restraint: no glass on
 * glass). Opaque with Reduce Transparency, as the bubble is. Decoration: VoiceOver has the bubble.
 */
function BubblePointer({ fromEnd }: { fromEnd: number }) {
  const appearance = useAppearance();
  const { glassVeil, glassOpaque } = useColorValues();
  const isReduced = useReducedTransparency();
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.pointer, { marginEnd: fromEnd - POINTER_WIDTH / 2 }]}
      testID="reader-voice-bubble-pointer"
    >
      <Svg width={POINTER_WIDTH} height={POINTER_HEIGHT}>
        <Path
          d={`M0 0 L${POINTER_WIDTH} 0 L${POINTER_WIDTH / 2} ${POINTER_HEIGHT} Z`}
          fill={isReduced ? glassOpaque : glassVeil}
          fillOpacity={isReduced ? 1 : glassVeilMinimum.panel[appearance]}
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  pointer: { alignSelf: 'flex-end', width: POINTER_WIDTH, height: POINTER_HEIGHT },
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
