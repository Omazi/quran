import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type LayoutRectangle,
  type TextLayoutEvent,
} from 'react-native';

import { quranStructure } from '@/data/quran';
import {
  PAGE_COUNT,
  sajdasOnPage,
  splitVerseWords,
  type DivisionStart,
  type VerseRef,
} from '@/domain/quran';
import type { ReaderScript } from '@/store';
import {
  AppText,
  ContentUnavailable,
  Icon,
  layout,
  quranDisplayText,
  readerShapes,
  spacing,
  useColors,
  useColorValues,
  type IconSymbol,
} from '@/ui';

import { READER_CONFIG } from './config';
import type { VerseLook } from './follow-model';
import {
  PhoneticBasmala,
  PhoneticNote,
  PhoneticVerses,
  type PagePhonetics,
} from './phonetic-blocks';
import { pageSection } from './reading-sections';
import { scriptTextStyle, VERSE_MARK_FONT_FAMILY } from './script-fonts';
import { ScriptText } from './script-text';
import { PageThreadView } from './page-thread-view';
import { buildSectionBlocks, type SectionBlock, type SectionVerse } from './section-content';
import { SurahCartouche } from './surah-cartouche';
import { MarginMarker } from './margin-marker';
import {
  lineMiddleAt,
  markersInParagraph,
  quarterMarkerKey,
  sajdaMarkerKey,
  sajdaMarkersInParagraph,
  type LaidOutLine,
} from './margin-markers';
import { SajdaMarker } from './sajda-marker';
import { VerseNumberBubble } from './verse-number-bubble';
import { VerseWords } from './verse-words';

const ERROR_SYMBOL: IconSymbol = { ios: 'exclamationmark.triangle', android: 'warning' };
/** The small star on each side of the page number (maquette-wow, `.pg-mark`). */
const STAR_SYMBOL: IconSymbol = { ios: 'sparkle', android: 'star' };
/**
 * Between the verse and its mark, the no-break space the publisher prints there (docs/DATA_SOURCES
 * .md, section 1): a mark never starts a line on its own.
 */
const BEFORE_MARK = ' ';
const BETWEEN_VERSES = ' ';
/** The light on a gold number is round around it, like the light of the recitation (D146). */
const MARK_LIGHT_OFFSET = { width: 0, height: 0 } as const;

export interface PageSectionViewProps {
  page: number;
  script: ReaderScript;
  /** The reader's text size factor, on top of Dynamic Type. */
  textScale: number;
  textOf: (ref: VerseRef) => string;
  /** A tap on the text shows or hides the bars. */
  onTap: () => void;
  /** Where each surah segment of the page lies inside the section, for the bar. */
  onSegmentLayout: (page: number, index: number, surah: number, frame: LayoutRectangle) => void;
  /** Where the verses of each surah segment lie inside it, for the scroll that follows a voice. */
  onParagraphLayout: (page: number, index: number, frame: LayoutRectangle) => void;
  /**
   * While a recitation is followed (spec 3b): how a verse looks, given its number of words in the
   * script shown; null when the voice has not reached it. Null when nothing is followed.
   */
  lookOfVerse: ((ref: VerseRef, wordCount: number) => VerseLook | null) | null;
  /**
   * The phonetics (D58): null for the Arabic alone with the tap on the bars, the page as before.
   * Otherwise the Latin under each verse, or alone, and the words that open their sheet.
   */
  phonetics: PagePhonetics | null;
  /**
   * Opens the sheet of a verse, « Comprendre » (D99): a tap on its gold number, or a long press on
   * its words. Null (the default) while the sheet is not offered: the page is as before.
   */
  onOpenVerse?: ((ref: VerseRef) => void) | null;
  /**
   * The verse whose gold number teaches, once, that a verse can be touched (D146, validated
   * mockup `lecteur-v2`, planche 3 A); null the rest of the time, and the page is as before.
   */
  taughtVerse?: VerseRef | null;
  /** A touch on the teaching bubble: it goes. */
  onTaughtDismiss?: () => void;
  /** The teaching bubble was drawn: only then is it spent. */
  onTaughtShown?: () => void;
  /** With Reduce Motion the bubble appears without travel. */
  isMotionReduced?: boolean;
}

/** What a verse of a paragraph needs to draw itself. */
type LookOfVerse = PageSectionViewProps['lookOfVerse'];

/**
 * One page of the mushaf in the scroll (D41): its verses flowing as one paragraph per surah,
 * right to left and justified like a printed page, each followed by its mark; a surah that begins
 * here opens with its framed gold title and the basmala; along the page, in the outer margin, its
 * water thread; the page ends with "page n" between two small gold stars and two fading rules
 * (validated mockup of 27 November 2026, shots 14 to 16, 20 to 22). Memoised: the list draws a
 * page once while the person reads around it; its thread redraws alone.
 *
 * The page lays out left to right in every interface language, so that the outer margin and its
 * thread stay on the left, where the Arabic lines end; the text inside reads right to left.
 */
export const PageSectionView = memo(function PageSectionView({
  page,
  script,
  textScale,
  textOf,
  onTap,
  onSegmentLayout,
  onParagraphLayout,
  lookOfVerse,
  phonetics,
  onOpenVerse = null,
  taughtVerse = null,
  onTaughtDismiss,
  onTaughtShown,
  isMotionReduced = false,
}: PageSectionViewProps) {
  const { t } = useTranslation('reader');
  const blocks = useMemo((): readonly SectionBlock[] | null => {
    try {
      return buildSectionBlocks(pageSection(quranStructure, page), textOf, script);
    } catch (error) {
      console.error(`Page ${page} cannot be shown.`, error);
      return null;
    }
  }, [page, script, textOf]);
  const base = scriptTextStyle(script);
  const textSize = base.fontSize * textScale;
  const lineHeight = base.lineHeight * textScale;
  // The markers of the margin that fall on this page (D95), placed once their line is laid out:
  // the top of each surah segment in the page, and each marker's height inside its segment.
  const starts = useMemo(() => quranStructure.divisionStartsOnPage(page), [page]);
  // The verses of prostration on the page (D104), marked in the same margin.
  const sajdas = useMemo(() => sajdasOnPage(quranStructure, page), [page]);
  const [segmentTops, setSegmentTops] = useState<Readonly<Record<number, number>>>({});
  const [markerSpots, setMarkerSpots] = useState<
    Readonly<Record<string, { segment: number; y: number }>>
  >({});
  /** Where the taught verse's gold number lies: its segment and the middle of its line. */
  const [taughtSpot, setTaughtSpot] = useState<{ segment: number; y: number } | null>(null);
  // An unchanged spot keeps the same state: no new draw, no loop with the paragraph's effect.
  const placeTaught = useCallback(
    (segment: number, y: number) =>
      setTaughtSpot((current) =>
        current !== null && current.segment === segment && current.y === y
          ? current
          : { segment, y },
      ),
    [],
  );
  const placeMarkers = useCallback(
    (segment: number, spots: readonly { key: string; y: number }[]) =>
      setMarkerSpots((current) => {
        // Unchanged spots keep the same state: no new draw, no loop with the paragraph's effect.
        const changed = spots.filter((spot) => {
          const known = current[spot.key];
          return known === undefined || known.segment !== segment || known.y !== spot.y;
        });
        if (changed.length === 0) return current;
        const next = { ...current };
        for (const spot of changed) next[spot.key] = { segment, y: spot.y };
        return next;
      }),
    [],
  );

  if (blocks === null) {
    return (
      <View style={styles.error} testID={`page-section-${page}-error`}>
        <ContentUnavailable
          title={t('page.error.title')}
          description={t('page.error.description')}
          symbol={ERROR_SYMBOL}
        />
      </View>
    );
  }

  // One group per surah segment: its header and basmala, then its verses, which end the group.
  const groups: { surah: number; blocks: SectionBlock[] }[] = [];
  let pending: SectionBlock[] = [];
  for (const block of blocks) {
    pending.push(block);
    if (block.kind === 'verses') {
      groups.push({ surah: block.surah, blocks: pending });
      pending = [];
    }
  }

  return (
    <Pressable
      // The text is not a button: the tap is a shortcut, VoiceOver keeps the bars (spec 2).
      accessible={false}
      onPress={onTap}
      testID={`page-section-${page}`}
      style={styles.section}
    >
      <View style={styles.body}>
        <PageThreadView page={page} />
        {starts.map((start) => {
          const spot = markerSpots[quarterMarkerKey(start.quarter)];
          const top = spot === undefined ? undefined : segmentTops[spot.segment];
          if (spot === undefined || top === undefined) return null;
          return <MarginMarker key={start.quarter} start={start} y={top + spot.y} />;
        })}
        {sajdas.map((ref) => {
          const key = sajdaMarkerKey(ref);
          const spot = markerSpots[key];
          const top = spot === undefined ? undefined : segmentTops[spot.segment];
          if (spot === undefined || top === undefined) return null;
          return <SajdaMarker key={key} verse={ref} y={top + spot.y} />;
        })}
        {taughtVerse === null ||
        taughtSpot === null ||
        onTaughtDismiss === undefined ||
        onTaughtShown === undefined ||
        segmentTops[taughtSpot.segment] === undefined ? null : (
          <VerseNumberBubble
            y={segmentTops[taughtSpot.segment]! + taughtSpot.y}
            isMotionReduced={isMotionReduced}
            onDismiss={onTaughtDismiss}
            onShown={onTaughtShown}
          />
        )}
        {groups.map((group, index) => (
          <View
            key={group.surah}
            testID={`page-${page}-segment-${index}`}
            onLayout={(event: LayoutChangeEvent) => {
              const frame = event.nativeEvent.layout;
              setSegmentTops((current) =>
                current[index] === frame.y ? current : { ...current, [index]: frame.y },
              );
              onSegmentLayout(page, index, group.surah, frame);
            }}
          >
            {group.blocks.map((block, blockIndex) => (
              <Block
                key={blockIndex}
                block={block}
                script={script}
                textSize={textSize}
                lineHeight={lineHeight}
                textScale={textScale}
                lookOfVerse={lookOfVerse}
                phonetics={phonetics}
                onOpenVerse={onOpenVerse}
                onTap={onTap}
                taughtVerse={taughtVerse}
                onTaughtSpot={(y) => placeTaught(index, y)}
                starts={starts}
                sajdas={sajdas}
                onMarkers={(spots) => placeMarkers(index, spots)}
                onLayout={
                  block.kind === 'verses'
                    ? (event: LayoutChangeEvent) =>
                        onParagraphLayout(page, index, event.nativeEvent.layout)
                    : undefined
                }
              />
            ))}
          </View>
        ))}
      </View>
      <PageFooter page={page} />
    </Pressable>
  );
});

interface BlockProps {
  block: SectionBlock;
  script: ReaderScript;
  textSize: number;
  lineHeight: number;
  textScale: number;
  lookOfVerse: LookOfVerse;
  phonetics: PagePhonetics | null;
  /** Opens the sheet of a verse (D99); null when it is not offered. */
  onOpenVerse: ((ref: VerseRef) => void) | null;
  /** A tap on the text: shows or hides the bars. */
  onTap: () => void;
  /** The verse whose gold number teaches (D146), or null. */
  taughtVerse: VerseRef | null;
  /** Where that number's line falls, from the top of its surah segment. */
  onTaughtSpot: (y: number) => void;
  /** The quarters of hizb that start on the page, for their markers in the margin (D95). */
  starts: readonly DivisionStart[];
  /** The verses of prostration on the page, for their markers in the margin (D104). */
  sajdas: readonly VerseRef[];
  /** Where those of this paragraph fall, from the top of its surah segment, by marker key. */
  onMarkers: (spots: readonly { key: string; y: number }[]) => void;
  onLayout?: (event: LayoutChangeEvent) => void;
}

const base = scriptTextStyle;

/**
 * The text given to the font of `script`: the Uthmani text through `quranDisplayText` (the
 * publisher's signs as Amiri Quran draws them, D53); the simple script as it is.
 */
function shownIn(script: ReaderScript): (text: string) => string {
  return script === 'uthmani' ? quranDisplayText : (text) => text;
}

function Block({
  block,
  script,
  textSize,
  lineHeight,
  textScale,
  lookOfVerse,
  phonetics,
  onOpenVerse,
  onTap,
  taughtVerse,
  onTaughtSpot,
  starts,
  sajdas,
  onMarkers,
  onLayout,
}: BlockProps) {
  const display = phonetics?.display ?? 'arabic';
  if (block.kind === 'surah-header') {
    return (
      <View style={styles.header}>
        <SurahCartouche surah={block.surah} textSize={textSize} lineHeight={lineHeight} />
        {display === 'phonetic' ? <PhoneticNote /> : null}
      </View>
    );
  }
  if (block.kind === 'basmala') {
    return (
      <View style={phonetics !== null && display !== 'arabic' ? styles.basmala : undefined}>
        {display === 'phonetic' ? null : (
          <ScriptText
            script={script}
            textSize={textSize}
            lineHeight={lineHeight}
            align="center"
            testID="basmala"
          >
            {shownIn(script)(block.text)}
          </ScriptText>
        )}
        {phonetics !== null && display !== 'arabic' ? (
          <PhoneticBasmala
            phonetics={phonetics}
            textScale={textScale}
            textSize={textSize}
            lineHeight={lineHeight}
          />
        ) : null}
      </View>
    );
  }
  const align =
    textSize <= base(script).fontSize * READER_CONFIG.justifyUpToScale ? 'justify' : 'auto';
  if (phonetics !== null && display !== 'arabic') {
    return (
      <PhoneticVerses
        surah={block.surah}
        verses={block.verses}
        phonetics={phonetics}
        script={script}
        shown={shownIn(script)}
        textSize={textSize}
        lineHeight={lineHeight}
        textScale={textScale}
        align={align}
        lookOfVerse={lookOfVerse}
        onLayout={onLayout}
      />
    );
  }
  return (
    <ArabicVerses
      block={block}
      script={script}
      textSize={textSize}
      lineHeight={lineHeight}
      align={align}
      lookOfVerse={lookOfVerse}
      phonetics={phonetics}
      onOpenVerse={onOpenVerse}
      onTap={onTap}
      taughtVerse={taughtVerse}
      onTaughtSpot={onTaughtSpot}
      starts={starts}
      sajdas={sajdas}
      onMarkers={onMarkers}
      onLayout={onLayout}
    />
  );
}

/**
 * The verses of a surah segment as one Arabic paragraph. Once laid out, it tells where the verses
 * that open a quarter of hizb begin (the middle of their line, from the top of the segment), so
 * the margin can carry their marker at that height (D95). The text itself is untouched.
 */
function ArabicVerses({
  block,
  script,
  textSize,
  lineHeight,
  align,
  lookOfVerse,
  phonetics,
  onOpenVerse,
  onTap,
  taughtVerse,
  onTaughtSpot,
  starts,
  sajdas,
  onMarkers,
  onLayout,
}: Omit<BlockProps, 'block' | 'textScale'> & {
  block: Extract<SectionBlock, { kind: 'verses' }>;
  align: 'justify' | 'auto';
}) {
  const shown = shownIn(script);
  // What the paragraph writes for each verse, its mark and the space after it included.
  const paragraph = useMemo(
    () =>
      block.verses.map((verse, index) => ({
        surah: verse.surah,
        verse: verse.verse,
        written: `${shown(verse.text)}${BEFORE_MARK}${verse.mark}${
          index === block.verses.length - 1 ? '' : BETWEEN_VERSES
        }`,
      })),
    [block.verses, shown],
  );
  const markers = useMemo(
    () => [
      ...markersInParagraph(starts, paragraph).map(({ start, offset }) => ({
        key: quarterMarkerKey(start.quarter),
        offset,
      })),
      ...sajdaMarkersInParagraph(sajdas, paragraph).map(({ ref, offset }) => ({
        key: sajdaMarkerKey(ref),
        offset,
      })),
    ],
    [paragraph, sajdas, starts],
  );
  /**
   * Where the gold number of the taught verse is written in the paragraph (D146): at the end of
   * that verse's own text, before the space that separates it from the next verse.
   */
  const taughtOffset = useMemo(() => {
    if (taughtVerse === null) return null;
    let offset = 0;
    for (const entry of paragraph) {
      if (entry.surah === taughtVerse.surah && entry.verse === taughtVerse.verse) {
        return offset + entry.written.length - BETWEEN_VERSES.length;
      }
      offset += entry.written.length;
    }
    return null;
  }, [paragraph, taughtVerse]);
  // The two measures come in either order: the box in its segment, the lines in the box.
  const [boxTop, setBoxTop] = useState<number | null>(null);
  const [lines, setLines] = useState<readonly LaidOutLine[] | null>(null);
  useEffect(() => {
    if (taughtOffset === null || boxTop === null || lines === null) return;
    const middle = lineMiddleAt(lines, Math.max(0, taughtOffset - 1));
    if (middle !== null) onTaughtSpot(boxTop + middle);
  }, [boxTop, lines, onTaughtSpot, taughtOffset]);
  useEffect(() => {
    if (markers.length === 0 || boxTop === null || lines === null) return;
    const spots: { key: string; y: number }[] = [];
    for (const { key, offset } of markers) {
      const middle = lineMiddleAt(lines, offset);
      if (middle !== null) spots.push({ key, y: boxTop + middle });
    }
    if (spots.length > 0) onMarkers(spots);
  }, [boxTop, lines, markers, onMarkers]);
  return (
    <ScriptText
      script={script}
      textSize={textSize}
      lineHeight={lineHeight}
      align={align}
      testID={`verses-${block.surah}-${block.verses[0]?.verse ?? 0}`}
      onLayout={(event: LayoutChangeEvent) => {
        setBoxTop(event.nativeEvent.layout.y);
        onLayout?.(event);
      }}
      onTextLayout={
        markers.length === 0 && taughtOffset === null
          ? undefined
          : (event: TextLayoutEvent) => setLines(event.nativeEvent.lines)
      }
    >
      {block.verses.map((verse, index) => (
        <VerseRun
          key={verse.verse}
          verse={verse}
          shown={shown}
          isLast={index === block.verses.length - 1}
          look={lookOfVerse?.(verse, splitVerseWords(verse.text).length) ?? null}
          textSize={textSize}
          isTaught={
            taughtVerse !== null &&
            taughtVerse.surah === verse.surah &&
            taughtVerse.verse === verse.verse
          }
          phonetics={phonetics}
          onOpenVerse={onOpenVerse}
          onTap={onTap}
        />
      ))}
    </ScriptText>
  );
}

/**
 * Whether a tap on the words of a verse opens their phonetics: the Latin words follow the
 * Uthmani words, so in the simple script only a verse that counts its words alike can be tapped.
 */
function canTapWords(phonetics: PagePhonetics | null, verse: SectionVerse): boolean {
  if (phonetics === null || !phonetics.wordTap) return false;
  try {
    const uthmaniCount = splitVerseWords(phonetics.uthmaniTextOf(verse)).length;
    return uthmaniCount === splitVerseWords(verse.text).length;
  } catch {
    return false;
  }
}

/**
 * A verse inside the paragraph: its text, untouched (`VerseWords`: lit while a voice is followed,
 * tappable when a tap opens the phonetics), then its mark in the ornament colour.
 *
 * The gold number takes the same light as the recitation in two moments (D146, mockup
 * `lecteur-v2`, planche 3 A): once, the first time, while the bubble names what it does; and
 * under the finger all the while it is pressed, so a touch that lands by chance is answered
 * (feedback.md › Give people feedback for their actions). Nothing is added to the page the rest
 * of the time: no ring, no mark of any kind around the text (owner, 11 December 2026).
 */
function VerseRun({
  verse,
  shown,
  isLast,
  look,
  textSize,
  isTaught,
  phonetics,
  onOpenVerse,
  onTap,
}: {
  verse: SectionVerse;
  shown: (text: string) => string;
  isLast: boolean;
  look: VerseLook | null;
  textSize: number;
  isTaught: boolean;
  phonetics: PagePhonetics | null;
  onOpenVerse: ((ref: VerseRef) => void) | null;
  onTap: () => void;
}) {
  const { t } = useTranslation('verse');
  const colors = useColors();
  const { followNowLight } = useColorValues();
  const [isPressed, setPressed] = useState(false);
  const open =
    onOpenVerse === null
      ? undefined
      : () => onOpenVerse({ surah: verse.surah, verse: verse.verse });
  const selected = phonetics?.selected ?? null;
  const isThisVerse =
    selected !== null && selected.surah === verse.surah && selected.verse === verse.verse;
  const isTappable = canTapWords(phonetics, verse);
  return (
    <>
      <VerseWords
        text={verse.text}
        shown={shown}
        look={look}
        textSize={textSize}
        selectedWord={isThisVerse && isTappable ? selected.word : null}
        onWordPress={
          isTappable && phonetics !== null
            ? (word) => phonetics.onWordPress({ surah: verse.surah, verse: verse.verse, word })
            : undefined
        }
        fadesUpcoming={false}
        onLongPress={open}
        // With a long press the words take the touch: a short one still shows or hides the bars.
        onVersePress={open === undefined ? undefined : onTap}
        testID={`verse-${verse.surah}:${verse.verse}`}
      />
      <Text
        // The Uthmani's mark in both scripts, drawn by the Quran font (audit A à Z, défaut 26).
        style={[
          { color: colors.ornament, fontFamily: VERSE_MARK_FONT_FAMILY },
          isTaught || isPressed
            ? {
                textShadowColor: followNowLight,
                textShadowOffset: MARK_LIGHT_OFFSET,
                textShadowRadius: textSize * READER_CONFIG.recitedLight.glowReachEm,
              }
            : null,
        ]}
        onPress={open}
        onPressIn={open === undefined ? undefined : () => setPressed(true)}
        onPressOut={open === undefined ? undefined : () => setPressed(false)}
        suppressHighlighting
        // The gold number opens the sheet of its verse (D99): VoiceOver finds it among the links.
        accessibilityRole={open === undefined ? undefined : 'link'}
        accessibilityLabel={open === undefined ? undefined : t('openVerse', { verse: verse.verse })}
        testID={`verse-mark-${verse.surah}:${verse.verse}`}
      >{`${BEFORE_MARK}${verse.mark}`}</Text>
      {isLast ? null : BETWEEN_VERSES}
    </>
  );
}

/**
 * Where one page of the mushaf ends and the next begins: the number of the page that comes,
 * "page 294", between two small gold stars, and two rules that fade towards the margins
 * (maquette-wow, `.pg-mark`: the mark stands before the page it names), in the light gold of the
 * surah's frame. After the last page, the rules and one star only. VoiceOver hears "Fin de la
 * page 293". The rules take plain colours: they are gradients.
 */
function PageFooter({ page }: { page: number }) {
  const { t } = useTranslation('reader');
  const { ornamentLine } = useColorValues();
  const clear = `${ornamentLine}00`;
  return (
    <View
      style={styles.footer}
      accessible
      accessibilityLabel={t('page.footerSpoken', { page })}
      testID={`page-footer-${page}`}
    >
      <View
        style={[
          styles.rule,
          { backgroundImage: `linear-gradient(90deg, ${clear}, ${ornamentLine})` },
        ]}
      />
      <Icon symbol={STAR_SYMBOL} textStyle="footnote" color="ornament" />
      {page < PAGE_COUNT ? (
        <>
          <AppText variant="footnote" color="inkSecondary" align="center">
            {t('page.footer', { page: page + 1 })}
          </AppText>
          <Icon symbol={STAR_SYMBOL} textStyle="footnote" color="ornament" />
        </>
      ) : null}
      <View
        style={[
          styles.rule,
          { backgroundImage: `linear-gradient(90deg, ${ornamentLine}, ${clear})` },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    direction: 'ltr',
    paddingLeft: readerShapes.pageMarginThread,
    paddingRight: readerShapes.pageMarginOther,
  },
  body: { paddingVertical: spacing.xs },
  header: { paddingTop: spacing.lg, paddingBottom: spacing.sm },
  basmala: { paddingBottom: spacing.md },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + spacing.xs,
    paddingVertical: spacing.md,
  },
  rule: { flex: 1, height: layout.outlineWidth },
  error: { paddingVertical: spacing.xl, paddingHorizontal: layout.screenMargin },
});
