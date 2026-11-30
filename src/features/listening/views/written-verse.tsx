import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { quranDisplayText, useColors } from '@/ui';
import { quranTextStyles, type QuranTextStyleName } from '@/ui/tokens';

import { FOUND_MOTION } from '../config';

/** One word of a verse, or the mark that ends it, in the order they are read. */
export interface VerseToken {
  readonly text: string;
  readonly isVerseMark: boolean;
}

/**
 * The words of the verses, cut only at the spaces of the text as the data layer gives it, each
 * verse followed by its end mark. The words themselves are never changed here: the display form
 * of the Quran font (`quranDisplayText`) is applied when they are drawn.
 */
export function verseTokens(
  verses: readonly { readonly text: string; readonly mark: string }[],
): VerseToken[] {
  return verses.flatMap(({ text, mark }) => [
    ...text
      .split(' ')
      .filter((word) => word !== '')
      .map((word) => ({ text: word, isVerseMark: false })),
    { text: mark, isVerseMark: true },
  ]);
}

/** When each word starts to appear, in milliseconds from the start of the writing. */
export function wordDelays(count: number): number[] {
  if (count <= 0) return [];
  const { wordStaggerMs, wordsMaxStaggerMs } = FOUND_MOTION;
  const stagger = Math.min(wordStaggerMs, wordsMaxStaggerMs / Math.max(1, count - 1));
  return Array.from({ length: count }, (_, index) => index * stagger);
}

export interface WrittenVerseProps {
  readonly tokens: readonly VerseToken[];
  /** When the writing starts, from the moment the view appears. */
  readonly startMs: number;
  readonly reducedMotion: boolean;
  /** The whole verse, said once by VoiceOver: never word by word (plan 1.3). */
  readonly accessibilityLabel: string;
  /** The size of the words: the sheet's passage (default), or the deep water's (D89). */
  readonly variant?: QuranTextStyleName;
  /** `ink` on paper (default); `gold` on the deep water, words and marks (D89). */
  readonly tone?: 'ink' | 'gold';
  readonly testID?: string;
}

const EASE_OUT = Easing.bezier(...FOUND_MOTION.easeOut);

/**
 * The verse writes itself word after word, from the right, as ink does (award review v3; grug,
 * Apple Design Award 2026: "the text of the day is written like ink on paper"). Each word is its
 * own line box in a wrapping right-to-left row, centred; Arabic letters join only within a word,
 * so cutting at the spaces changes no shape. Each word moves by its opacity and a small rise only,
 * on the UI thread (animate skill › step 4). Reduce Motion: all words fade in together, still.
 * One element for VoiceOver, in Arabic (voiceover.md › Descriptions).
 */
export function WrittenVerse({
  tokens,
  startMs,
  reducedMotion,
  accessibilityLabel,
  variant = 'foundVerse',
  tone = 'ink',
  testID,
}: WrittenVerseProps) {
  const delays = wordDelays(tokens.length);
  const style = quranTextStyles[variant];
  return (
    <View
      style={[styles.row, { columnGap: style.fontSize / 4 }]}
      accessible
      accessibilityLabel={accessibilityLabel}
      accessibilityLanguage="ar"
      testID={testID}
    >
      {tokens.map((token, index) => (
        <Word
          key={`${index}-${token.text}`}
          token={token}
          delayMs={reducedMotion ? 0 : startMs + (delays[index] ?? 0)}
          reducedMotion={reducedMotion}
          variant={variant}
          tone={tone}
        />
      ))}
    </View>
  );
}

function Word({
  token,
  delayMs,
  reducedMotion,
  variant,
  tone,
}: {
  token: VerseToken;
  delayMs: number;
  reducedMotion: boolean;
  variant: QuranTextStyleName;
  tone: 'ink' | 'gold';
}) {
  const colors = useColors();
  const shown = useSharedValue(0);
  useEffect(() => {
    const duration = reducedMotion ? FOUND_MOTION.reducedMs : FOUND_MOTION.wordMs;
    shown.set(withDelay(delayMs, withTiming(1, { duration, easing: EASE_OUT })));
  }, [delayMs, reducedMotion, shown]);
  const style = useAnimatedStyle(() => ({
    opacity: shown.get(),
    transform: [{ translateY: reducedMotion ? 0 : (1 - shown.get()) * FOUND_MOTION.wordRise }],
  }));
  const { fontFamily, fontSize, lineHeight, ramp } = quranTextStyles[variant];
  const color =
    tone === 'gold' ? colors.goldLight : token.isVerseMark ? colors.ornament : colors.ink;
  return (
    <Animated.View style={style}>
      <Text
        dynamicTypeRamp={ramp}
        style={[styles.word, { fontFamily, fontSize, lineHeight }, { color }]}
      >
        {token.isVerseMark ? token.text : quranDisplayText(token.text)}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Right to left in every interface: the first word is on the right.
  row: {
    direction: 'rtl',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  word: { writingDirection: 'rtl', textAlign: 'center' },
});
