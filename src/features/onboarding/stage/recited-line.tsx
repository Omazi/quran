import { useMemo, useRef } from 'react';
import { StyleSheet, Text, View, type ColorValue, type LayoutChangeEvent } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';

import type { MushafPage } from '@/domain/quran';
import { verseMarkText } from '@/features/listening/passage-words';
import {
  bandCentredLine,
  fontFamily,
  getWritingDirection,
  inkLine,
  inkMetrics,
  quranDisplayText,
  useColors,
  useColorValues,
  voiceStoryLayout as L,
} from '@/ui';

import { STORY_MOTION } from '../config';
import { recitedLines, type RecitedLine } from '../recitation';
import { parallaxShift } from '../story-clock';
import {
  introArrival,
  pageValue,
  smooth,
  verseLineLook,
  verseWordOpacity,
  versePillLook,
} from '../story-math';
import type { VerseClock } from '../use-story-clock';
import type { StageProps } from './stage-props';

/**
 * Al-Fatiha under the garden (`.fline`): one verse at a time, a gold pill on the word the voice is
 * on. The line and its lit words follow the verse's own clock (story-clock.ts, `stepVerse`): when
 * a page is chosen, its line comes and its words light one after the other at the pace of a
 * recitation, whatever the speed of the swipe. The words are page 1 of the mushaf as the data
 * layer gives them, in the Quran font (Amiri Quran, through `quranDisplayText`, D53); nothing is
 * typed or changed. After the revival the line rises away with its page. Decorative: the pages say
 * what it shows, so it keeps its size at every text size (it is part of the picture, laid out to
 * the point with the garden and the thread; typography skill › scale essential content first).
 */
export function RecitedVerse({
  fatiha,
  verse,
  ...stage
}: StageProps & { fatiha: MushafPage | null; verse: VerseClock }) {
  const { position, linked, pager, veil, engine, layout, pages, marks, reducedMotion } = stage;
  const lines = useMemo(() => (fatiha === null ? [] : recitedLines(fatiha)), [fatiha]);
  const voices = useMemo(() => pages.map((page) => page.voice), [pages]);
  const isRightToLeft = getWritingDirection() === 'rtl';
  const whole = useAnimatedStyle(() => {
    // The line leaves with its page, under the finger, as the garden does.
    const after = linked.get() - marks.revival;
    const leaving = after <= 0 ? 1 : 1 - smooth(after * STORY_MOTION.presenceRate);
    // Arrives 160 ms after the first frame, rising 10 points (motion spec §2).
    const arrival = introArrival(
      engine.introMs.get(),
      STORY_MOTION.introLineDelayMs,
      reducedMotion,
    );
    const leave = after > 0 && !reducedMotion ? -after * STORY_MOTION.lineLeaveTravel : 0;
    return {
      // Out of sight for the instant the scene is set on a far page's state (story-clock.ts).
      opacity: leaving * arrival * veil.get(),
      transform: [
        // Nearer than the garden: it drifts a little more as the pages pass (story-clock.ts).
        {
          translateX: parallaxShift(
            pager.get(),
            STORY_MOTION.lineDepth,
            layout.width,
            isRightToLeft,
            reducedMotion,
          ),
        },
        { translateY: leave + (1 - arrival) * L.introLineRise },
      ],
    };
  });
  if (lines.length === 0) return null;
  return (
    <Animated.View
      style={[styles.line, { top: layout.verseTop }, whole]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="onboarding-recited-line"
    >
      {lines.map((line, index) => (
        <VerseLine
          key={line.start}
          line={line}
          index={index}
          verse={verse}
          position={position}
          voices={voices}
          reducedMotion={reducedMotion}
        />
      ))}
    </Animated.View>
  );
}

interface VerseLineProps {
  readonly line: RecitedLine;
  readonly index: number;
  readonly verse: VerseClock;
  readonly position: SharedValue<number>;
  readonly voices: readonly number[];
  readonly reducedMotion: boolean;
}

function VerseLine({ line, index, verse, position, voices, reducedMotion }: VerseLineProps) {
  const colors = useColors();
  const values = useColorValues();
  const boxes = useSharedValue<(readonly [number, number])[]>([]);
  const measured = useRef<(readonly [number, number])[]>([]);
  const onWordLayout = (word: number) => (event: LayoutChangeEvent) => {
    const { x, width } = event.nativeEvent.layout;
    measured.current[word] = [x, width];
    if (measured.current.filter(Boolean).length === line.words.length)
      boxes.set([...measured.current]);
  };
  const look = useAnimatedStyle(() => {
    const shown = verseLineLook(index, verse.line.get(), verse.shown.get(), reducedMotion);
    // The basmala is not said twice: on the first page it is written in gold ink above the earth
    // (first-drop.ts, D61), so its line under the garden stays unseen.
    const opacity = index === BASMALA_LINE ? 0 : shown.opacity;
    return { opacity, transform: [{ translateY: shown.translateY }] };
  });
  // The pill is three pieces moved and stretched by transforms only: two round ends that keep
  // their shape, and a middle stretched between them (a single view stretched to its word, as
  // before, had its corners squeezed: owner's iPhone, 28 November 2026). The pieces are opaque and
  // overlap by half a point; the pill's own opacity is given to their parent, so no seam shows.
  const shape = useDerivedValue(() =>
    versePillLook(
      verse.lit.get(),
      line.start,
      boxes.get(),
      pageValue(voices, position.get()),
      L.versePillPad,
    ),
  );
  const pill = useAnimatedStyle(() => ({ opacity: shape.get().opacity * L.versePillOpacity }));
  const pillStart = useAnimatedStyle(() => ({ transform: [{ translateX: shape.get().x }] }));
  const pillMiddle = useAnimatedStyle(() => {
    const { x, width } = shape.get();
    const between = Math.max(0, width - 2 * L.versePillRadius) + 2 * PILL_OVERLAP;
    return {
      transform: [
        { translateX: x + L.versePillRadius - PILL_OVERLAP },
        { scaleX: between / L.pillBaseWidth },
      ],
    };
  });
  const pillEnd = useAnimatedStyle(() => {
    const { x, width } = shape.get();
    return {
      transform: [{ translateX: x + Math.max(L.versePillRadius, width - L.versePillRadius) }],
    };
  });
  const tint = { backgroundColor: values.versePill };
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.verse, look]}>
      <View style={styles.row}>
        {/* A lane that reads left to right: the pill is placed with the words' physical
            coordinates, which a right-to-left interface would otherwise mirror (D105). */}
        <View style={styles.pillLane} pointerEvents="none">
          <Animated.View style={[styles.pill, pill]} testID="onboarding-verse-pill">
            <Animated.View style={[styles.pillPiece, styles.pillStart, tint, pillStart]} />
            <Animated.View style={[styles.pillPiece, styles.pillMiddle, tint, pillMiddle]} />
            <Animated.View style={[styles.pillPiece, styles.pillEnd, tint, pillEnd]} />
          </Animated.View>
        </View>
        {line.words.map((word, k) => (
          <Word
            key={k}
            text={word}
            index={line.start + k}
            lit={verse.lit}
            position={position}
            voices={voices}
            color={colors.heading}
            onLayout={onWordLayout(k)}
          />
        ))}
        {line.endsVerse ? (
          <Text
            allowFontScaling={false}
            style={[styles.text, styles.mark, { color: colors.ornament }]}
          >
            {verseMarkText(line.verse)}
          </Text>
        ) : null}
      </View>
    </Animated.View>
  );
}

function Word({
  text,
  index,
  lit,
  position,
  voices,
  color,
  onLayout,
}: {
  text: string;
  index: number;
  lit: SharedValue<number>;
  position: SharedValue<number>;
  voices: readonly number[];
  color: ColorValue;
  onLayout: (event: LayoutChangeEvent) => void;
}) {
  const style = useAnimatedStyle(() => ({
    opacity: verseWordOpacity(lit.get(), index, pageValue(voices, position.get())),
  }));
  return (
    <Animated.Text
      onLayout={onLayout}
      accessibilityLanguage="ar"
      allowFontScaling={false}
      style={[styles.text, { color }, style]}
      testID={`onboarding-verse-word-${index}`}
    >
      {quranDisplayText(text)}
    </Animated.Text>
  );
}

/**
 * The line of each word: it holds every glyph of the Quran font, and the text takes it as its own
 * height (`inkLine`: a text measured in a row of 46 points was given 46 points on the iPhone and
 * lost the tails of its letters). The letters sit in the middle of the row, where the pill is
 * centred. The verse's mark is smaller: its own lift, in the same line.
 */
export const VERSE_TEXT_LINE = inkLine(inkMetrics.quran, L.verseTextSize);
/** The first of the recited lines is the basmala (1:1). */
const BASMALA_LINE = 0;
const MARK_LINE = bandCentredLine(inkMetrics.quran, L.verseMarkSize, VERSE_TEXT_LINE.lineHeight);
/** The pieces of the pill overlap by half a point: no gap between them at any place on screen. */
const PILL_OVERLAP = 0.5;

const styles = StyleSheet.create({
  line: { position: 'absolute', left: 0, right: 0, height: L.verseLineHeight },
  verse: { alignItems: 'center' },
  // A verse reads right to left in every interface.
  row: {
    flexDirection: 'row',
    direction: 'rtl',
    alignItems: 'center',
    gap: L.verseTextSize * L.verseLineGapEm,
    height: L.verseLineHeight,
  },
  text: {
    fontFamily: fontFamily.quran,
    fontSize: L.verseTextSize,
    lineHeight: VERSE_TEXT_LINE.lineHeight,
    height: VERSE_TEXT_LINE.height,
    transform: [{ translateY: VERSE_TEXT_LINE.translateY }],
  },
  mark: { fontSize: L.verseMarkSize, transform: [{ translateY: MARK_LINE.translateY }] },
  pillLane: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, direction: 'ltr' },
  // Centred on the row, taller than it: the pill holds the signs over and under its word.
  pill: {
    position: 'absolute',
    left: 0,
    top: (L.verseLineHeight - L.versePillHeight) / 2,
    height: L.versePillHeight,
  },
  pillPiece: { position: 'absolute', left: 0, top: 0, height: L.versePillHeight },
  pillStart: {
    width: L.versePillRadius,
    borderTopLeftRadius: L.versePillRadius,
    borderBottomLeftRadius: L.versePillRadius,
  },
  pillMiddle: { width: L.pillBaseWidth, transformOrigin: 'left' },
  pillEnd: {
    width: L.versePillRadius,
    borderTopRightRadius: L.versePillRadius,
    borderBottomRightRadius: L.versePillRadius,
  },
});
