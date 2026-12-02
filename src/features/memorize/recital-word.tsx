import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { firstLetterShare, type RecitalHint, type RecitalMark } from '@/domain/memorize';
import {
  ARABIC_INK_OFFSET_EM,
  fontFamily,
  motion,
  quranDisplayText,
  radius,
  useColors,
  useQuranInkRoom,
  useReducedMotion,
} from '@/ui';

import { MEMORIZE_SCREEN_CONFIG } from './config';

const EASE_OUT = Easing.bezier(...motion.curves.out);

/**
 * One word of the recital, laid out from the start at its final place but invisible: it appears
 * where it belongs as it is recited: the blank page writes itself (ui-award `memorize-recital`,
 * D96). It comes out of the paper by its opacity and a rise of a few points in 0.3 s, on the UI
 * thread (Reanimated); with Reduce Motion, a plain fade. The last word said is green (« le dernier
 * mot dit est vert »), the ones before it take the ink.
 * - `hint` 1: only its first letter, in gold (`firstLetterShare` of the word is shown, the rest is
 *   hidden; the word itself is never cut);
 * - `hint` 2: the whole word, very faint;
 * - `red`: the right word in red on a rose pill wrapped around its ink;
 * - `helped`: in ink, underlined with gold dots; `unheard`: faint ink.
 */
export function RecitalWord({
  word,
  mark,
  hint,
  size,
  isLatest = false,
  testID,
}: {
  word: string;
  mark: RecitalMark;
  hint: RecitalHint;
  size: number;
  /** The last word said: green, as the voice's words (`followSaid`). */
  isLatest?: boolean;
  testID: string;
}) {
  const colors = useColors();
  const isReduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const isShown = mark !== 'hidden';
  const reveal = useSharedValue(isShown ? 1 : 0);
  useEffect(() => {
    if (!isShown) {
      reveal.set(0);
      return;
    }
    reveal.set(
      withTiming(1, {
        duration: isReduced
          ? MEMORIZE_SCREEN_CONFIG.reducedRevealMs
          : MEMORIZE_SCREEN_CONFIG.revealMs,
        easing: EASE_OUT,
      }),
    );
  }, [isShown, isReduced, reveal]);
  const rise = isReduced ? 0 : MEMORIZE_SCREEN_CONFIG.wordRise;
  const revealStyle = useAnimatedStyle(() => ({
    opacity: reveal.get(),
    transform: [{ translateY: (1 - reveal.get()) * rise }],
  }));

  // The word as Amiri Quran draws the publisher's signs (D53); the stored word for its share.
  const shown = quranDisplayText(word);
  const lineHeight = size * 2;
  const color =
    mark === 'red'
      ? colors.followRereadInk
      : mark === 'unheard'
        ? colors.followUpcomingInk
        : isLatest && mark === 'recited'
          ? colors.followSaid
          : colors.ink;
  // Room for the signs that go past the word's line (ink-centre.ts): the line is 2 em, the font's
  // ink goes further, and a text view draws nothing outside its frame.
  const room = useQuranInkRoom(size, lineHeight);
  const text = { fontFamily: fontFamily.quran, fontSize: size, lineHeight, color, ...room };
  // The pill is centred on the ink, not on the line: the measured offset of the font.
  const pillHeight = size * 1.35;
  const pillTop = (lineHeight - pillHeight) / 2 + ARABIC_INK_OFFSET_EM.quran * size;
  return (
    <View
      testID={testID}
      accessibilityElementsHidden={!isShown}
      importantForAccessibility={isShown ? 'auto' : 'no-hide-descendants'}
      style={styles.word}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      {mark === 'red' ? (
        <View
          testID={`${testID}-pill`}
          style={[
            styles.pill,
            { top: pillTop, height: pillHeight, backgroundColor: colors.followRereadBack },
          ]}
        />
      ) : null}
      <Animated.Text style={[text, revealStyle]}>{shown}</Animated.Text>
      {mark === 'helped' ? (
        <View style={[styles.dots, { borderColor: colors.ornamentLine, bottom: size * 0.35 }]} />
      ) : null}
      {!isShown && hint === 1 && width > 0 ? (
        <View
          testID={`${testID}-first-letter`}
          style={[styles.clip, { width: width * firstLetterShare(word) }]}
        >
          <Text style={[text, styles.full, { width, color: colors.ornament }]}>{shown}</Text>
        </View>
      ) : null}
      {!isShown && hint === 2 ? (
        <Text testID={`${testID}-whole`} style={[text, styles.overlay, { opacity: 0.3 }]}>
          {shown}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  word: { direction: 'rtl' },
  pill: { position: 'absolute', start: -6, end: -6, borderRadius: radius.s },
  dots: {
    position: 'absolute',
    start: '10%',
    end: '10%',
    borderBottomWidth: 1.5,
    borderStyle: 'dotted',
  },
  clip: { position: 'absolute', top: 0, bottom: 0, start: 0, overflow: 'hidden' },
  full: { position: 'absolute', start: 0, top: 0, writingDirection: 'rtl' },
  overlay: { position: 'absolute', start: 0, top: 0 },
});
