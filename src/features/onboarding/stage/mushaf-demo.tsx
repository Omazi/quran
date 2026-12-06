import { useEffect, useId, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { quranStructure } from '@/data/quran';
import type { MushafPage } from '@/domain/quran';
import { verseMarkText } from '@/features/listening/passage-words';
import { starPath } from '@/features/listening/rosette/rosette-geometry';
import {
  bandCentredLine,
  inkLine,
  fontFamily,
  inkMetrics,
  quranDisplayText,
  textStyles,
  useColorValues,
  voiceStoryLayout as L,
  voiceStoryDetails as D,
  voiceStoryShadows,
} from '@/ui';

import { STORY_MOTION } from '../config';
import {
  RECITED_SURAH,
  currentWord,
  fixedAmount,
  highlightBox,
  pageLines,
  paperWordLook,
  readPillLook,
  rereadAmount,
  shakeOffset,
  stillMoment,
  wordLook,
  type Recitation,
  type WordBox,
} from '../recitation';
import { followBarOffset, presence } from '../story-math';
import type { VoicePageLayout } from '../stage-layout';
import type { StageProps } from './stage-props';

/**
 * The voice page (page 11 of the prototype, `.mushaf` and `.follow`): Al-Fatiha on its mushaf
 * page, at night, as page 1 of the data lays it out; its words light one by one as a voice
 * recites them, one word read wrong turns red while the bar says "Relis ce mot", then it is read
 * again. The bar sits on its own line under the page, never over the page or the words (owner,
 * 27 November 2026; `voicePageLayout`); the thread of the voice comes to rest in it.
 *
 * The highlight fits each word exactly: every word is its own Text, laid out by the system on its
 * line (a line break included), measured with `onLayout`; the highlight takes that box and glides
 * to the next word in 180 ms (MOTION-SPEC.md §4). No play button:
 * the app has no licensed recitation audio yet, and the owner forbids shipping an unfinished
 * feature (TODO in docs/specs/ui-lot1.md, A.3): the words light up silently.
 *
 * The demonstration runs on the UI thread from its own clock (`recitationMs`), only near its page;
 * with "reduce motion" it stays on the word to read again.
 */
export function MushafDemo({
  fatiha,
  recitation,
  followY,
  voice,
  ...stage
}: StageProps & {
  fatiha: MushafPage | null;
  recitation: Recitation | null;
  followY: SharedValue<number>;
  voice: VoicePageLayout;
}) {
  const { position, engine, marks, reducedMotion } = stage;
  const { t, i18n } = useTranslation(['onboarding', 'reader']);
  const colors = useColorValues();
  const id = `page-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  const lines = useMemo(() => (fatiha === null ? [] : pageLines(fatiha)), [fatiha]);
  const boxes = useSharedValue<WordBox[]>([]);
  const rows = useRef<{ x: number; y: number }[]>([]);
  const words = useRef<{ row: number; x: number; y: number; width: number; height: number }[]>([]);
  /** Where each word's group (the word and the verse mark after it) sits on its row. */
  const groups = useRef<number[]>([]);
  const wordCount = lines.reduce((sum, line) => sum + line.words.length, 0);
  const publishBoxes = () => {
    const all = words.current;
    if (
      all.filter(Boolean).length !== wordCount ||
      rows.current.filter(Boolean).length !== lines.length
    )
      return;
    boxes.set(
      all.map((word) => {
        const row = rows.current[word.row] ?? { x: 0, y: 0 };
        const group = groups.current[all.indexOf(word)] ?? 0;
        return {
          x: row.x + group + word.x,
          y: row.y + word.y,
          width: word.width,
          height: word.height,
        };
      }),
    );
  };
  // The thread of the voice comes to rest in the middle of the bar.
  useEffect(() => {
    followY.set(voice.barTop + L.followHeight / 2);
  }, [followY, voice.barTop]);
  const still = recitation === null ? 0 : stillMoment(recitation);
  const clockOf = (ms: number) => {
    'worklet';
    return reducedMotion ? still : ms;
  };
  const card = useAnimatedStyle(() => {
    const d = position.get() - marks.voice;
    const shown = presence(position.get(), marks.voice);
    const m = STORY_MOTION;
    return {
      opacity: shown,
      transform: reducedMotion
        ? []
        : d < 0
          ? [{ translateY: -d * m.pageEnterTravel }, { scale: 1 + d * m.pageEnterScale }]
          : [{ translateY: -d * m.pageLeaveTravel }, { scale: 1 - d * m.pageLeaveScale }],
    };
  });
  // The bar trails the page in and lands with it; the thread of the voice rides inside it.
  const bar = useAnimatedStyle(() => ({
    opacity: presence(position.get(), marks.voice),
    transform: [{ translateY: followBarOffset(position.get(), marks.voice, reducedMotion) }],
  }));
  if (recitation === null) return null;
  const surah = quranStructure.surah(RECITED_SURAH);
  // The letters sit in the middle of each line, where the pills behind the words are centred:
  // Amiri Quran's letters sit low in its tall box (D53, ink-centre.ts). The text's line holds every
  // glyph of the font and is the text's own height (`inkLine`): measured inside the page's shorter
  // row, a word was given the row's height on the iPhone and lost what hangs under its letters
  // (the same fault as the recited line, owner's iPhone, 28 November 2026). The row around it
  // keeps the page's line. The words are part of a picture laid out to the point: they keep their
  // size at every text size (`allowFontScaling={false}`).
  const line = inkLine(inkMetrics.quran, voice.pageTextSize);
  const textStyle = {
    fontFamily: fontFamily.quran,
    fontSize: voice.pageTextSize,
    lineHeight: line.lineHeight,
    height: line.height,
    transform: [{ translateY: line.translateY }],
  };
  const markSize = voice.pageTextSize * (L.verseMarkSize / L.verseTextSize);
  const markStyle = {
    fontSize: markSize,
    transform: [
      { translateY: bandCentredLine(inkMetrics.quran, markSize, line.lineHeight).translateY },
    ],
  };
  const pill = { pad: L.pagePillPad, height: voice.pillHeight };
  return (
    <>
      <Animated.View
        style={[
          styles.card,
          { top: voice.pageTop, height: voice.cardHeight, boxShadow: voiceStoryShadows.page },
          card,
        ]}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        testID="onboarding-mushaf"
      >
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.storyPageTop} />
              <Stop offset="1" stopColor={colors.storyPageBottom} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" rx={L.pageRadius} fill={`url(#${id})`} />
        </Svg>
        <View style={[styles.frame, { borderColor: colors.storyPageRule }]}>
          <View style={[styles.frameInner, { borderColor: colors.storyPageRuleSoft }]} />
        </View>
        <Corner place={styles.cornerTopStart} colors={colors} />
        <Corner place={styles.cornerTopEnd} colors={colors} />
        <Corner place={styles.cornerBottomStart} colors={colors} />
        <Corner place={styles.cornerBottomEnd} colors={colors} />
        <View style={[styles.head, { marginTop: voice.headTop, height: voice.headHeight }]}>
          <Svg
            style={StyleSheet.absoluteFill}
            width="100%"
            height="100%"
            viewBox="0 0 300 46"
            preserveAspectRatio="none"
          >
            <Path
              d={CARTOUCHE_OUTER}
              fill={colors.storyPillRead}
              fillOpacity={0.27}
              stroke={colors.storyPageGold}
              strokeWidth={D.pageRuleWidth}
              vectorEffect="non-scaling-stroke"
            />
            <Path
              d={CARTOUCHE_INNER}
              fill="none"
              stroke={colors.storyPageRule}
              strokeWidth={D.pageRuleSoftWidth}
              vectorEffect="non-scaling-stroke"
            />
          </Svg>
          <Text
            style={[styles.headText, { color: colors.storyPageInk }]}
            accessibilityLanguage="ar"
          >
            {t('reader:page.surahTitle', { name: surah.nameArabic })}
          </Text>
        </View>
        <View style={styles.lines}>
          <ReadPill
            boxes={boxes}
            pill={pill}
            recitation={recitation}
            clock={engine.recitationMs}
            toClock={clockOf}
            color={colors.storyPillRead}
          />
          <StatePill
            boxes={boxes}
            pill={pill}
            recitation={recitation}
            clock={engine.recitationMs}
            toClock={clockOf}
            kind="reread"
            color={colors.storyPillReread}
            edge={colors.storyPillRereadEdge}
          />
          <StatePill
            boxes={boxes}
            pill={pill}
            recitation={recitation}
            clock={engine.recitationMs}
            toClock={clockOf}
            kind="fixed"
            color={colors.storyPillFixed}
          />
          {lines.map((line, row) => (
            <View
              key={row}
              style={[
                styles.row,
                // The row keeps the page's line; the text's taller line (the whole font) overflows
                // it evenly, and each word's box says where it lies (D53).
                { gap: voice.pageTextSize * L.verseWordGapEm, height: voice.pageLineHeight },
              ]}
              onLayout={(event) => {
                const { x, y } = event.nativeEvent.layout;
                rows.current[row] = { x, y };
                publishBoxes();
              }}
            >
              {line.words.map((word, position) => {
                const end = line.verseEnds.find((verseEnd) => verseEnd.afterWordIndex === position);
                return (
                  <View
                    key={word.index}
                    style={styles.wordGroup}
                    onLayout={(event) => {
                      groups.current[word.index] = event.nativeEvent.layout.x;
                      publishBoxes();
                    }}
                  >
                    <MushafWord
                      text={word.text}
                      index={word.index}
                      recitation={recitation}
                      clock={engine.recitationMs}
                      toClock={clockOf}
                      textStyle={textStyle}
                      colors={colors}
                      onLayout={(event) => {
                        const { x, y, width, height } = event.nativeEvent.layout;
                        words.current[word.index] = { row, x, y, width, height };
                        publishBoxes();
                      }}
                    />
                    {end === undefined ? null : (
                      <Text
                        allowFontScaling={false}
                        style={[textStyle, markStyle, { color: colors.storyPageGold }]}
                      >
                        {verseMarkText(end.verse)}
                      </Text>
                    )}
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      </Animated.View>
      <Animated.View
        style={[styles.follow, { top: voice.barTop, boxShadow: voiceStoryShadows.follow }, bar]}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        testID="onboarding-follow-bar"
      >
        <FollowBarSurface />
        <PillVoice
          level={engine.level}
          clock={engine.clock}
          reducedMotion={reducedMotion}
          color={colors.onFollowBar}
        />
        <View style={styles.followText}>
          <Text
            style={[
              textStyles.calloutEmphasized,
              styles.followTitle,
              { color: colors.onFollowBar },
            ]}
            numberOfLines={1}
          >
            {t('recitation.listening')}
          </Text>
          <View style={styles.followSub}>
            {Array.from({ length: surah.verseCount }, (_, verse) => (
              <VerseSubtitle
                key={verse}
                verse={verse + 1}
                text={t('recitation.verse', {
                  // The name in the language of the interface: Arabic in Arabic (D122).
                  surah: i18n.language === 'ar' ? surah.nameArabic : surah.nameTransliterated,
                  verse: verse + 1,
                })}
                recitation={recitation}
                clock={engine.recitationMs}
                toClock={clockOf}
                color={colors.onFollowBarSecondary}
              />
            ))}
            <RereadSubtitle
              label={t('recitation.reread')}
              word={lines.flatMap((line) => line.words)[recitation.reread]?.text ?? ''}
              recitation={recitation}
              clock={engine.recitationMs}
              toClock={clockOf}
              colors={colors}
            />
          </View>
        </View>
      </Animated.View>
    </>
  );
}

type ColorValues = ReturnType<typeof useColorValues>;
type ToClock = (ms: number) => number;

/** The cartouche of the surah's name, drawn in the 300 × 46 box it is stretched to (`.mhead`). */
const CARTOUCHE_OUTER = 'M14 23 L30 4 H270 L286 23 L270 42 H30 Z';
const CARTOUCHE_INNER = 'M22 23 L34 8 H266 L278 23 L266 38 H34 Z';

/** A corner of the page: the eight-pointed star of the hizb quarters, in gold, and its heart. */
function Corner({ place, colors }: { place: object; colors: ColorValues }) {
  const half = L.pageCorner / 2;
  return (
    <View style={[styles.corner, place]}>
      <Svg width={L.pageCorner} height={L.pageCorner}>
        <Path
          d={starPath(half, half, half * D.pageStarShare)}
          fill={colors.storyPageTop}
          stroke={colors.storyPageGold}
          strokeWidth={D.pageStarWidth}
        />
        <Circle cx={half} cy={half} r={D.pageStarHeart} fill={colors.storyPageGold} />
      </Svg>
    </View>
  );
}

function FollowBarSurface() {
  const colors = useColorValues();
  const id = `follow-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={colors.followBarStart} />
          <Stop offset="1" stopColor={colors.followBarEnd} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" rx={L.followHeight / 2} fill={`url(#${id})`} />
    </Svg>
  );
}

interface ClockProps {
  readonly recitation: Recitation;
  readonly clock: SharedValue<number>;
  readonly toClock: ToClock;
}

function MushafWord({
  text,
  index,
  recitation,
  clock,
  toClock,
  textStyle,
  colors,
  onLayout,
}: ClockProps & {
  text: string;
  index: number;
  textStyle: object;
  colors: ColorValues;
  onLayout: (event: LayoutChangeEvent) => void;
}) {
  // Opacity only (no colour animated per frame): on paper, as the reader (D98), the ink of the
  // words to come and of the word heard, the green of the words said, the red of the word to read
  // again: three layers of the same word.
  const base = useAnimatedStyle(() => ({
    opacity: paperWordLook(wordLook(recitation, index, toClock(clock.get()))).ink,
  }));
  const said = useAnimatedStyle(() => ({
    opacity: paperWordLook(wordLook(recitation, index, toClock(clock.get()))).said,
  }));
  const red = useAnimatedStyle(() => ({
    opacity: paperWordLook(wordLook(recitation, index, toClock(clock.get()))).red,
  }));
  const isReread = index === recitation.reread;
  // The word read wrong shakes as it turns red (motion spec §8); "reduce motion" stops the clock.
  const shake = useAnimatedStyle(() => ({
    transform: [{ translateX: isReread ? shakeOffset(recitation, toClock(clock.get())) : 0 }],
  }));
  return (
    <Animated.View
      onLayout={onLayout}
      style={isReread ? shake : undefined}
      testID={`onboarding-word-${index}`}
    >
      <Animated.Text
        allowFontScaling={false}
        style={[textStyle, { color: colors.storyPageInk }, base]}
        accessibilityLanguage="ar"
      >
        {quranDisplayText(text)}
      </Animated.Text>
      <Animated.Text
        allowFontScaling={false}
        style={[textStyle, styles.overlay, { color: colors.storyPageSaid }, said]}
      >
        {quranDisplayText(text)}
      </Animated.Text>
      {isReread ? (
        <Animated.Text
          allowFontScaling={false}
          style={[textStyle, styles.overlay, { color: colors.storyPageReread }, red]}
        >
          {quranDisplayText(text)}
        </Animated.Text>
      ) : null}
    </Animated.View>
  );
}

/** How many bars the voice draws inside the pill (the mockup's `.o-pill` bars). */
const PILL_BARS = 12;

/**
 * The voice inside the pill "J'écoute" (the mockup's bars at the start of the pill): bars that
 * follow the voice's level, each swaying at its own pace; transforms only, still with "reduce
 * motion". They belong to the pill and slide with its page.
 */
function PillVoice({
  level,
  clock,
  reducedMotion,
  color,
}: {
  level: SharedValue<number>;
  clock: SharedValue<number>;
  reducedMotion: boolean;
  color: string;
}) {
  return (
    <View style={styles.pillVoice} pointerEvents="none">
      {Array.from({ length: PILL_BARS }, (_, index) => (
        <PillVoiceBar
          key={index}
          index={index}
          level={level}
          clock={clock}
          reducedMotion={reducedMotion}
          color={color}
        />
      ))}
    </View>
  );
}

function PillVoiceBar({
  index,
  level,
  clock,
  reducedMotion,
  color,
}: {
  index: number;
  level: SharedValue<number>;
  clock: SharedValue<number>;
  reducedMotion: boolean;
  color: string;
}) {
  const style = useAnimatedStyle(() => {
    const envelope = Math.sin(((index + 0.5) / PILL_BARS) * Math.PI);
    const sway = reducedMotion
      ? 0.6
      : 0.55 + 0.45 * Math.sin(clock.get() * (5 + (index % 5)) + index * 1.7);
    const reach = D.pillVoiceMin + (1 - D.pillVoiceMin) * level.get() * sway * envelope;
    return { transform: [{ scaleY: Math.max(D.pillVoiceMin, Math.min(1, reach)) }] };
  });
  return <Animated.View style={[styles.pillVoiceBar, { backgroundColor: color }, style]} />;
}

/** The highlight's size: its padding either side of the word, and its height (1.45 em). */
interface PillSize {
  readonly pad: number;
  readonly height: number;
}

/**
 * The highlight placed on the word's own box, by its frame (not a scale of a base width: the
 * corners stay round and nothing depends on a transform's origin).
 */
function pillFrame(box: WordBox, pill: PillSize) {
  'worklet';
  const frame = highlightBox(box, pill.pad, pill.height);
  return { left: frame.x, top: frame.y, width: frame.width, height: frame.height };
}

function ReadPill({
  boxes,
  pill,
  color,
  ...clock
}: ClockProps & { boxes: SharedValue<WordBox[]>; pill: PillSize; color: string }) {
  const { recitation, clock: ms, toClock } = clock;
  const style = useAnimatedStyle(() => {
    const look = readPillLook(recitation, boxes.get(), toClock(ms.get()));
    return {
      opacity: boxes.get().length === 0 ? 0 : look.opacity,
      ...pillFrame(look.box, pill),
    };
  });
  return (
    <Animated.View
      style={[styles.pill, { backgroundColor: color }, style]}
      testID="onboarding-word-highlight"
    />
  );
}

function StatePill({
  boxes,
  pill,
  kind,
  color,
  edge,
  ...clock
}: ClockProps & {
  boxes: SharedValue<WordBox[]>;
  pill: PillSize;
  kind: 'reread' | 'fixed';
  color: string;
  edge?: string;
}) {
  const { recitation, clock: ms, toClock } = clock;
  const style = useAnimatedStyle(() => {
    const t = toClock(ms.get());
    const box = boxes.get()[recitation.reread];
    if (box === undefined) return { opacity: 0 };
    return {
      opacity: kind === 'reread' ? rereadAmount(recitation, t) : fixedAmount(recitation, t),
      ...pillFrame(box, pill),
    };
  });
  return (
    <Animated.View
      style={[
        styles.pill,
        { backgroundColor: color },
        edge === undefined
          ? null
          : { borderBottomWidth: D.pageRereadEdge, borderBottomColor: edge },
        style,
      ]}
    />
  );
}

function VerseSubtitle({
  verse,
  text,
  color,
  ...clock
}: ClockProps & { verse: number; text: string; color: string }) {
  const { recitation, clock: ms, toClock } = clock;
  const style = useAnimatedStyle(() => {
    const t = toClock(ms.get());
    const current = recitation.verses[currentWord(recitation, t)] ?? 1;
    const reread = rereadAmount(recitation, t);
    return {
      opacity: (current === verse ? 1 : 0) * (1 - reread),
      transform: [{ translateY: -L.subtitleTravel * reread }],
    };
  });
  return (
    <Animated.Text
      style={[textStyles.subhead, styles.subtitle, { color }, style]}
      numberOfLines={1}
    >
      {text}
    </Animated.Text>
  );
}

function RereadSubtitle({
  label,
  word,
  colors,
  ...clock
}: ClockProps & { label: string; word: string; colors: ColorValues }) {
  const { recitation, clock: ms, toClock } = clock;
  const style = useAnimatedStyle(() => {
    const reread = rereadAmount(recitation, toClock(ms.get()));
    return { opacity: reread, transform: [{ translateY: L.subtitleTravel * (1 - reread) }] };
  });
  return (
    <Animated.View style={[styles.subtitle, styles.rereadRow, style]}>
      <Text style={[textStyles.subhead, { color: colors.onFollowBarSecondary }]}>{label} </Text>
      <Text
        allowFontScaling={false}
        style={[styles.rereadWord, { color: colors.onFollowBar }]}
        accessibilityLanguage="ar"
      >
        {quranDisplayText(word)}
      </Text>
    </Animated.View>
  );
}

const REREAD_LINE = inkLine(inkMetrics.quran, D.followWordSize);

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    start: L.pageInset,
    end: L.pageInset,
    borderRadius: L.pageRadius,
    paddingBottom: L.pageBottomPadOwn,
    transformOrigin: '50% 40%',
  },
  frame: {
    position: 'absolute',
    top: L.pageFrameInset,
    bottom: L.pageFrameInset,
    start: L.pageFrameInset,
    end: L.pageFrameInset,
    borderWidth: 1,
    borderRadius: L.pageFrameRadius,
  },
  frameInner: {
    position: 'absolute',
    top: L.pageFrameGap,
    bottom: L.pageFrameGap,
    start: L.pageFrameGap,
    end: L.pageFrameGap,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: D.pageFrameInnerRadius,
  },
  corner: { position: 'absolute', width: L.pageCorner, height: L.pageCorner },
  cornerTopStart: { top: D.pageCornerOffset, start: D.pageCornerOffset },
  cornerTopEnd: { top: D.pageCornerOffset, end: D.pageCornerOffset },
  cornerBottomStart: { bottom: D.pageCornerOffset, start: D.pageCornerOffset },
  cornerBottomEnd: { bottom: D.pageCornerOffset, end: D.pageCornerOffset },
  head: {
    marginBottom: D.pageHeadBottom,
    alignSelf: 'center',
    width: `${L.pageHeadWidthShare * 100}%`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headText: { fontFamily: fontFamily.quranTitle, fontSize: L.pageHeadTextSize },
  lines: { paddingHorizontal: L.pagePadding, paddingTop: D.pageLinesTop },
  // A line of the mushaf reads right to left in every interface.
  row: { flexDirection: 'row', direction: 'rtl', justifyContent: 'center' },
  wordGroup: { flexDirection: 'row', direction: 'rtl', alignItems: 'center', gap: D.pageMarkGap },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0 },
  pill: {
    position: 'absolute',
    left: 0,
    top: 0,
    borderRadius: L.pagePillRadius,
  },
  follow: {
    position: 'absolute',
    start: L.followInset,
    end: L.followInset,
    height: L.followHeight,
    borderRadius: L.followHeight / 2,
  },
  pillVoice: {
    position: 'absolute',
    start: L.followWaveStart,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: D.pillVoiceGap,
  },
  pillVoiceBar: {
    width: D.pillVoiceWidth,
    height: L.followWaveReach,
    borderRadius: D.pillVoiceWidth / 2,
  },
  followText: {
    position: 'absolute',
    start: L.followTextStart,
    end: L.followTextEnd,
    top: D.followTextTop,
  },
  followTitle: { lineHeight: D.followLineHeight },
  followSub: { height: D.followLineHeight },
  subtitle: { position: 'absolute', start: 0, top: 0, lineHeight: D.followLineHeight },
  rereadRow: { flexDirection: 'row', alignItems: 'center' },
  // The word to read again, beside its label in a row of 20 points: its line holds the font (a
  // line of 20 points for a font box of 39 cut the top of the letters on the iPhone, which keeps
  // the bottom of such a line), and its letters sit in the middle of the row.
  rereadWord: {
    fontFamily: fontFamily.quran,
    fontSize: D.followWordSize,
    lineHeight: REREAD_LINE.lineHeight,
    height: REREAD_LINE.height,
    // Taller than its row: it takes the row's height in the layout, and overflows it evenly.
    marginVertical: (D.followLineHeight - REREAD_LINE.height) / 2,
    transform: [{ translateY: REREAD_LINE.translateY }],
  },
});
