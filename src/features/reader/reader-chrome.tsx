import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, { FadeIn, ReduceMotion, cubicBezier } from 'react-native-reanimated';

import { useGenderedTranslation } from '@/features/gender';
import {
  AppText,
  AppearanceScope,
  Icon,
  ProgressRing,
  fadedColor,
  getWritingDirection,
  layout,
  motion,
  radius,
  readerShapes,
  spacing,
  stateOpacity,
  useBackdropGradient,
  useColors,
  useColorValues,
  useElevation,
  useReducedMotion,
  type IconSymbol,
  ltrFigure,
} from '@/ui';

import { BOTTOM_BAR_GAP, useBottomBarFit } from './bottom-bar-fit';
import { READER_CONFIG } from './config';
import { surahDisplayName } from './surah-name';

const BACK_SYMBOL: IconSymbol = { ios: 'chevron.backward', android: 'arrow_back_ios_new' };
const BOOKMARK_SYMBOL: IconSymbol = { ios: 'bookmark', android: 'bookmark_border' };
const BOOKMARK_FILLED_SYMBOL: IconSymbol = { ios: 'bookmark.fill', android: 'bookmark' };
const TEXT_SIZE_SYMBOL: IconSymbol = { ios: 'textformat.size', android: 'format_size' };
const MICROPHONE_SYMBOL: IconSymbol = { ios: 'mic.fill', android: 'mic' };
const HEADPHONES_SYMBOL: IconSymbol = { ios: 'headphones', android: 'headphones' };
const TEXT_SMALLER_SYMBOL: IconSymbol = {
  ios: 'textformat.size.smaller',
  android: 'text_decrease',
};
const TEXT_LARGER_SYMBOL: IconSymbol = { ios: 'textformat.size.larger', android: 'text_increase' };

const { glassControl, glassBarButton, sizeTrackWidth, sizeThumb, barsAway, mushaf } = readerShapes;
/** Built on first use: a module-level call would run wherever this file is merely imported. */
let stepAsideEasing: ReturnType<typeof cubicBezier> | undefined;
function getStepAsideEasing() {
  stepAsideEasing ??= cubicBezier(...motion.curves.out);
  return stepAsideEasing;
}

/**
 * The controls step aside while the page is read, and come back (ui-award `reader-immersed`:
 * « opacity 0, translateY(away) »): they fade and slide a few points toward their edge, on the
 * interface's ease-out (animate › Easing and duration). With Reduce Motion they only fade
 * (motion.md › Make motion optional; apple-design › Reduced motion: a fade, not a move).
 */
function stepAside(isVisible: boolean, away: number, isMotionReduced: boolean) {
  return {
    opacity: isVisible ? 1 : 0,
    transform: [{ translateY: isVisible || isMotionReduced ? 0 : away }],
    transitionProperty: ['opacity', 'transform'] as ('opacity' | 'transform')[],
    transitionDuration: isMotionReduced ? motion.reducedFadeMs : motion.durationsMs.standard,
    transitionTimingFunction: getStepAsideEasing(),
  };
}

/** Hidden controls keep their place and leave VoiceOver (going-full-screen.md › Best practices). */
function visibility(isVisible: boolean) {
  return {
    pointerEvents: isVisible ? ('box-none' as const) : ('none' as const),
    accessibilityElementsHidden: !isVisible,
    importantForAccessibility: isVisible ? ('auto' as const) : ('no-hide-descendants' as const),
  };
}

interface HeadGlyphProps {
  symbol: IconSymbol;
  label: string;
  onPress: () => void;
  isSelected?: boolean;
  /** Mirrors the symbol in Arabic outside iOS: only for symbols of reading order. */
  followsReadingOrder?: boolean;
  symbolTestID?: string;
  testID: string;
}

/**
 * A bare glyph of the head margin (D148, mockup `lecteur-v3/mushaf`, `.tete`): an SF Symbol in the
 * second ink on the paper of the sheet, no glass and no capsule (toolbars.md › Prefer
 * system-provided symbols without borders), the touch target 44 points all the same
 * (buttons.md › Best practices), dimmed while pressed (buttons.md › Always include a press state).
 * The symbols of reading order take their right-to-left form in Arabic (right-to-left.md ›
 * Interface icons): SF Symbols does it on iOS, Material Symbols are mirrored here.
 */
function HeadGlyph({
  symbol,
  label,
  onPress,
  isSelected,
  followsReadingOrder = false,
  symbolTestID,
  testID,
}: HeadGlyphProps) {
  const isMirrored =
    followsReadingOrder && Platform.OS !== 'ios' && getWritingDirection() === 'rtl';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={isSelected === undefined ? undefined : { selected: isSelected }}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.glyph, pressed && styles.pressed]}
    >
      <View style={isMirrored ? styles.mirrored : undefined}>
        <Icon symbol={symbol} textStyle="body" color="ink2" testID={symbolTestID} />
      </View>
    </Pressable>
  );
}

export interface ReaderTopBarProps {
  surah: number;
  page: number;
  juz: number;
  hizb: number;
  isBookmarked: boolean;
  isTextSizeOpen: boolean;
  /** False while a tap on the page hides the controls. */
  isVisible: boolean;
  /** The foot of the status bar: the head margin starts there. */
  top: number;
  onBack: () => void;
  onToggleBookmark: () => void;
  onToggleTextSize: () => void;
  /** « Pour Abdallah »: a dedicated reading (D59) names its person in the head margin. */
  dedication?: string;
}

/** Where the paper of the head margin starts to fade, in percent of its height. */
const HEAD_SOLID = ((mushaf.headRow - mushaf.headFade) / mushaf.headRow) * 100;

/** The emblem of a dedicated reading (« Lire pour un défunt »: the mockup's drop). */
const DEDICATION_SYMBOL: IconSymbol = { ios: 'drop', android: 'water_drop' };

/**
 * The head margin of the sheet (D148, mockup `lecteur-v3/mushaf`, `.tete`): the paper of the sheet
 * under the status bar, set in from the sides like the sheets, and in it three bare glyphs, back
 * on the leading side, bookmark and text size on the trailing side (toolbars.md › Item groupings:
 * leading navigation, trailing actions). The floating title pill is gone: the band at the head of
 * each sheet names the surah and its folio the page. VoiceOver keeps the heading it had, in the
 * middle of the row (surah, juz, hizb, page: voiceover.md › Navigation). The sheets scroll under
 * this margin and their text fades into its paper as it passes (layout.md › Differentiate
 * controls from content: a scroll edge effect, not a bar). The glyphs step aside with a tap on
 * the page and come back (going-full-screen.md › Prioritize content by temporarily hiding
 * toolbars); the paper stays, it is the top of the page.
 */
export function ReaderTopBar({
  surah,
  page,
  juz,
  hizb,
  isBookmarked,
  isTextSizeOpen,
  isVisible,
  top,
  onBack,
  onToggleBookmark,
  onToggleTextSize,
  dedication,
}: ReaderTopBarProps) {
  const { t } = useTranslation('reader');
  const isMotionReduced = useReducedMotion();
  const name = surahDisplayName(surah);
  const stops = useBackdropGradient('readerPage');
  const paper = stops[0]?.[1];
  const spoken = t('bar.titleSpoken', { surah: name, juz, hizb, page });
  return (
    <View
      pointerEvents="box-none"
      testID="reader-head"
      style={[
        styles.head,
        {
          top,
          backgroundColor: paper === undefined ? undefined : fadedColor(paper, 0),
          // The paper of the head, solid behind the glyphs, fading over its last points: the
          // text that slides under it fades into it, and a sheet at rest shows its frame whole.
          backgroundImage:
            paper === undefined
              ? undefined
              : `linear-gradient(180deg, ${paper} ${HEAD_SOLID}%, ${fadedColor(paper, 0)})`,
        },
      ]}
    >
      <Animated.View
        testID="reader-header"
        {...visibility(isVisible)}
        style={[styles.headRow, stepAside(isVisible, -barsAway, isMotionReduced)]}
      >
        <HeadGlyph
          symbol={BACK_SYMBOL}
          label={t('bar.back')}
          onPress={onBack}
          followsReadingOrder
          testID="reader-back"
        />
        <View
          accessible
          accessibilityRole="header"
          accessibilityLabel={dedication === undefined ? spoken : `${spoken}. ${dedication}`}
          style={styles.headTitle}
          testID="reader-title"
        >
          {dedication === undefined ? null : (
            <View style={styles.dedication} testID="reader-dedication">
              <Icon symbol={DEDICATION_SYMBOL} textStyle="footnote" color="ornament" />
              <AppText variant="footnote" color="ornament" numberOfLines={1}>
                {dedication}
              </AppText>
            </View>
          )}
        </View>
        <View style={styles.headActions}>
          <HeadGlyph
            symbol={isBookmarked ? BOOKMARK_FILLED_SYMBOL : BOOKMARK_SYMBOL}
            label={t('bar.bookmark')}
            onPress={onToggleBookmark}
            isSelected={isBookmarked}
            symbolTestID={
              isBookmarked ? 'reader-bookmark-symbol-filled' : 'reader-bookmark-symbol-empty'
            }
            testID="reader-bookmark"
          />
          <HeadGlyph
            symbol={TEXT_SIZE_SYMBOL}
            label={t('textSize.label')}
            onPress={onToggleTextSize}
            isSelected={isTextSizeOpen}
            testID="reader-text-size"
          />
        </View>
      </Animated.View>
    </View>
  );
}

export interface TextSizeRowProps {
  /** Zero-based step of the reader's text size, and how many there are. */
  step: number;
  stepCount: number;
  canShrinkText: boolean;
  canEnlargeText: boolean;
  onShrinkText: () => void;
  onEnlargeText: () => void;
  onChooseStep: (step: number) => void;
  /** Where the text size stands, for VoiceOver ("Taille 2 sur 5"). */
  value: string;
  /**
   * The track takes the row's width, filled with green up to the thumb (ui-award `reader-aa`,
   * the « Affichage » sheet, D91); otherwise the short track of the floating panel.
   */
  isWide?: boolean;
}

/**
 * The text size, the last row of the display panel under the "Tт" button (maquette-wow, shot 16;
 * maquette phonétique, shot 01): a small and a large text symbol at the ends of a track whose
 * thumb stands at the size chosen (sliders.md › Customize a slider's appearance: a small icon on
 * the leading side and a large one on the trailing side; minimum on the leading side). Five
 * steps, so the two symbols are buttons, one step each, dimmed at the end of the range, and a
 * touch or a drag on the track goes to the nearest step. VoiceOver hears the two buttons and the
 * size (steppers.md › Make the value obvious).
 */
export function TextSizeRow({
  step,
  stepCount,
  canShrinkText,
  canEnlargeText,
  onShrinkText,
  onEnlargeText,
  onChooseStep,
  value,
  isWide = false,
}: TextSizeRowProps) {
  const { t } = useTranslation('reader');
  const colors = useColors();
  const thumbShadow = useElevation('thumb');
  const [measuredWidth, setMeasuredWidth] = useState<number>(sizeTrackWidth);
  const trackWidth = isWide ? measuredWidth : sizeTrackWidth;
  const last = Math.max(1, stepCount - 1);
  const isRightToLeft = getWritingDirection() === 'rtl';
  const thumbStart = (step / last) * (trackWidth - sizeThumb);
  const choose = (event: GestureResponderEvent) => {
    const share = Math.min(1, Math.max(0, event.nativeEvent.locationX / trackWidth));
    // The smallest size is on the leading side: the right in Arabic (sliders.md › Use familiar
    // slider directions; right-to-left.md › Flip controls that show progress).
    onChooseStep(Math.round((isRightToLeft ? 1 - share : share) * last));
  };
  return (
    <View style={styles.sizePanel}>
      <SizeButton
        symbol={TEXT_SMALLER_SYMBOL}
        label={t('textSize.smaller')}
        value={value}
        isEnabled={canShrinkText}
        onPress={onShrinkText}
        testID="reader-text-smaller"
      />
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={choose}
        onResponderMove={choose}
        testID="reader-text-size-track"
        onLayout={isWide ? (event) => setMeasuredWidth(event.nativeEvent.layout.width) : undefined}
        style={[styles.trackRoom, isWide && styles.trackRoomWide]}
      >
        <View style={[styles.track, { backgroundColor: colors.glassTrack }]} />
        {isWide ? (
          <View
            style={[
              styles.trackFill,
              { backgroundColor: colors.action, width: thumbStart + sizeThumb / 2 },
            ]}
          />
        ) : null}
        <View
          style={[
            styles.thumb,
            {
              backgroundColor: colors.glassThumb,
              boxShadow: thumbShadow,
              start: thumbStart,
            },
          ]}
        />
      </View>
      <SizeButton
        symbol={TEXT_LARGER_SYMBOL}
        label={t('textSize.larger')}
        value={value}
        isEnabled={canEnlargeText}
        onPress={onEnlargeText}
        testID="reader-text-larger"
      />
    </View>
  );
}

function SizeButton({
  symbol,
  label,
  value,
  isEnabled,
  onPress,
  testID,
}: {
  symbol: IconSymbol;
  label: string;
  value: string;
  isEnabled: boolean;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityValue={{ text: value }}
      accessibilityState={{ disabled: !isEnabled }}
      disabled={!isEnabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.sizeButton,
        !isEnabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <Icon symbol={symbol} textStyle="body" color="ink" />
    </Pressable>
  );
}

export interface ReaderBindingProps {
  /** The room of the home indicator: the leather goes down to the foot of the screen. */
  bottomInset: number;
  /** The page being read: the binding shows it while its tools step aside. */
  page: number;
  /** False while a tap on the page hides the controls. */
  isVisible: boolean;
  /** What the binding carries: the tools of the page, or the bar of a recitation. */
  children: ReactNode;
  onLayout?: (event: LayoutChangeEvent) => void;
}

/**
 * The leather binding at the foot of the reader (D148, mockup `lecteur-v3/mushaf`, `.reliure`):
 * one band of leather the full width, a rule of gold along its top and a finer one inside it, its
 * shadow cast up on the sheets that slide under it. It swallows the floating pieces of the old
 * bottom bar: it carries the water given today, « Écouter » and « Réciter », and during a
 * recitation the bar of that recitation. Its row stands above the home indicator, the leather goes
 * down to the foot of the screen (layout.md › Guides and safe areas). The leather is dark in both
 * appearances: what it carries takes the night inks (dark-mode.md › Dark Mode colors: contrast on
 * the surface it lies on). When a tap on the page hides the controls, the leather stays — it is
 * the book — and the page number alone is tooled on it, where the tools were
 * (going-full-screen.md › Best practices; ui-award `reader-immersed`).
 */
export function ReaderBinding({
  bottomInset,
  page,
  isVisible,
  children,
  onLayout,
}: ReaderBindingProps) {
  const { t } = useTranslation('reader');
  const { readerLeather, readerLeatherDeep, shadow } = useColorValues();
  // The gold of the leather is the night gold: it is tooled on a dark surface in both appearances.
  const { ornamentLine } = useColorValues('dark');
  const isMotionReduced = useReducedMotion();
  return (
    <View
      testID="reader-binding"
      onLayout={onLayout}
      pointerEvents="box-none"
      style={[
        styles.binding,
        {
          paddingBottom: bottomInset,
          backgroundColor: readerLeatherDeep,
          backgroundImage: `linear-gradient(180deg, ${readerLeather}, ${readerLeatherDeep})`,
          borderTopColor: fadedColor(ornamentLine, mushaf.bindingRuleOpacity),
        },
      ]}
    >
      <View
        pointerEvents="none"
        style={[
          styles.bindingShadow,
          {
            backgroundImage: `linear-gradient(180deg, ${fadedColor(shadow, 0)}, ${fadedColor(
              shadow,
              mushaf.sheetShadowOpacity,
            )})`,
          },
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.bindingInnerRule,
          { backgroundColor: fadedColor(ornamentLine, mushaf.bindingInnerRuleOpacity) },
        ]}
      />
      <AppearanceScope appearance="dark">
        {/* The leather is dark in both appearances: what it carries takes the night inks. */}
        <View style={styles.bindingRow} testID="reader-binding-row" pointerEvents="box-none">
          {children}
          {isVisible ? null : (
            <Animated.View
              pointerEvents="none"
              entering={
                isMotionReduced
                  ? FadeIn.duration(motion.reducedFadeMs).reduceMotion(ReduceMotion.Never)
                  : FadeIn.duration(motion.durationsMs.standard)
              }
              style={styles.bindingPage}
              testID="reader-page-number"
            >
              <AppText
                variant="caption"
                color="ink2"
                align="center"
                style={ltrFigure}
                accessibilityLabel={t('bar.page', { page })}
              >
                {page}
              </AppText>
            </Animated.View>
          )}
        </View>
      </AppearanceScope>
    </View>
  );
}

export interface ReaderBottomBarProps {
  isVisible: boolean;
  /** The counter of the day: new pages today and the daily goal ("3 sur 5"). */
  todayPages: number;
  goalPages: number;
  /** « Réciter »: the app follows the recitation (the microphone). */
  onListen: () => void;
  /**
   * « Écouter »: a reciter reads and the text lights under the voice (refonte 11). Shown only when
   * given; the reader gives a handler that says « Bientôt » (D83: the owner chose to show it).
   */
  onListenToReciter?: () => void;
  /** « Écouter » leads to a reciter (flag `recitations` open, D103); otherwise it says « Bientôt ». */
  isReciterReady?: boolean;
  isMotionReduced: boolean;
  onLayout?: (event: LayoutChangeEvent) => void;
  /**
   * Where the middle of the water ring is across the window: what the reader's drop aims at while
   * it follows the finger, before the pill and its ring are there (D65).
   */
  onCounterCenter?: (centerX: number) => void;
  /**
   * How far the middle of « Réciter » is from the screen's trailing edge: where the bubble on
   * « Réciter » points (D120). « Réciter » is the last piece of the row, in both directions, and
   * the row stands the screen's margin from the edge.
   */
  onReciteCenterFromEnd?: (distance: number) => void;
}

/**
 * The tools the binding carries (D148, mockup `lecteur-v3/mushaf`, `.outils`): on the leading side
 * the water given today, a small ring of water with today's count inside it and « sur 5 pages »
 * beside it (the water stays the sign of progress, brand-spec; the counter is one VoiceOver
 * element that says the whole sentence, « Arrosage du jour : 3 pages sur 5 », voiceover.md ›
 * Navigation: grouped); on the trailing side « Écouter », its headphones and its word, bare on the
 * leather, and « Réciter », its word in gold inside a rule of gold — tooled leather, the one
 * marked control of the row (buttons.md › Style: style, not size, tells the preferred choice;
 * deviation 541: gold is a button here). With very large text the counter takes its own row; on a
 * narrow iPhone the buttons keep their symbol alone (D120). In Arabic the row is mirrored
 * (right-to-left.md › Flip controls that help people navigate).
 */
export function ReaderBottomBar({
  isVisible,
  todayPages,
  goalPages,
  onListen,
  onListenToReciter,
  isReciterReady = false,
  isMotionReduced,
  onLayout,
  onCounterCenter,
  onReciteCenterFromEnd,
}: ReaderBottomBarProps) {
  const { t } = useGenderedTranslation('reader');
  const ring = useRef<ComponentRef<typeof View>>(null);
  // With very large text the counter takes its own row above the two buttons: nothing is cut.
  const { fontScale } = useWindowDimensions();
  const isTextLarge = fontScale >= READER_CONFIG.stackBarFontScale;
  const reciteLabel = t('bar.recite');
  const reciterLabel = onListenToReciter === undefined ? '' : t('bar.reciter');
  const { fit, onRowLayout, onCounterLayout, onButtonsLayout } = useBottomBarFit({
    buttonCount: onListenToReciter === undefined ? 1 : 2,
    isTextLarge,
    labelsKey: `${reciterLabel}|${reciteLabel}|${fontScale}`,
  });
  const { isStacked, areButtonsLabelled } = fit;
  return (
    <Animated.View
      testID="reader-bottom-bar"
      {...visibility(isVisible)}
      onLayout={onLayout}
      style={[styles.tools, stepAside(isVisible, barsAway, isMotionReduced)]}
    >
      <View
        onLayout={onRowLayout}
        style={[styles.bottomRow, isStacked && styles.bottomRowStacked]}
        testID="reader-bar-row"
      >
        <View
          accessible
          accessibilityLabel={t('today.spoken', { count: todayPages, goal: goalPages })}
          style={[styles.counter, isStacked && styles.counterStacked]}
          testID="reader-today"
        >
          <View
            onLayout={onCounterLayout}
            style={styles.counterContent}
            testID="reader-today-content"
          >
            <View
              ref={ring}
              onLayout={() =>
                ring.current?.measureInWindow((x, _y, width) => onCounterCenter?.(x + width / 2))
              }
              testID="reader-today-ring-room"
            >
              <ProgressRing
                progress={goalPages > 0 ? Math.min(1, todayPages / goalPages) : 0}
                size="mini"
                tone="water"
                accessibilityLabel={t('today.caption')}
                accessibilityValue={t('today.spoken', { count: todayPages, goal: goalPages })}
                testID="reader-today-ring"
              >
                {/* The new number fades in when a drop lands; with Reduce Motion too, a fade
                being no movement (apple-design › Reduced motion: gentler, not none; D65). */}
                <Animated.View
                  key={todayPages}
                  entering={
                    isMotionReduced
                      ? FadeIn.duration(READER_CONFIG.counterMs).reduceMotion(ReduceMotion.Never)
                      : FadeIn.duration(READER_CONFIG.counterMs)
                  }
                >
                  <AppText
                    variant="caption"
                    emphasized
                    color="ink"
                    style={ltrFigure}
                    testID="reader-today-count"
                  >
                    {todayPages}
                  </AppText>
                </Animated.View>
              </ProgressRing>
            </View>
            <AppText variant="footnote" color="ink2" testID="reader-today-goal">
              {`${t('today.goal', { goal: goalPages })} ${t('today.caption')}`}
            </AppText>
          </View>
        </View>
        <View onLayout={onButtonsLayout} style={styles.barButtons} testID="reader-bar-buttons">
          {onListenToReciter === undefined ? null : (
            <BindingButton
              symbol={HEADPHONES_SYMBOL}
              label={reciterLabel}
              isLabelled={areButtonsLabelled}
              accessibilityLabel={t('bar.reciterSpoken')}
              accessibilityHint={isReciterReady ? t('bar.reciterHintReady') : t('bar.reciterHint')}
              isTooled={false}
              onPress={onListenToReciter}
              testID="reader-listen-reciter"
            />
          )}
          <BindingButton
            symbol={MICROPHONE_SYMBOL}
            label={reciteLabel}
            isLabelled={areButtonsLabelled}
            accessibilityLabel={t('bar.listen')}
            isTooled
            onPress={onListen}
            onLayout={(event) =>
              onReciteCenterFromEnd?.(layout.screenMargin + event.nativeEvent.layout.width / 2)
            }
            testID="reader-listen"
          />
        </View>
      </View>
    </Animated.View>
  );
}

/**
 * A button of the binding (D148, `.ecouter`, `.reciter`). « Écouter »: its symbol and its word,
 * bare on the leather. « Réciter »: its word in gold inside a capsule ruled in gold over a faint
 * wash, like a title tooled on a cover (deviation 541). Both 44 points to touch (buttons.md ›
 * Best practices), dimmed while pressed. Where the row is too narrow for the words (D120), the
 * symbol alone, in a 48-point circle for « Réciter »; VoiceOver hears the same name (buttons.md ›
 * Content: a symbol, a text label, or both).
 */
function BindingButton({
  symbol,
  label,
  isLabelled,
  accessibilityLabel,
  accessibilityHint,
  isTooled,
  onPress,
  onLayout,
  testID,
}: {
  symbol: IconSymbol;
  label: string;
  isLabelled: boolean;
  accessibilityLabel: string;
  accessibilityHint?: string;
  isTooled: boolean;
  onPress: () => void;
  onLayout?: (event: LayoutChangeEvent) => void;
  testID: string;
}) {
  const { ornament } = useColorValues();
  const tooling = isTooled
    ? {
        borderWidth: mushaf.reciteRule,
        borderColor: fadedColor(ornament, mushaf.reciteRuleOpacity),
        backgroundColor: fadedColor(ornament, mushaf.reciteWash),
      }
    : null;
  const tone = isTooled ? 'ornament' : 'ink';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      onLayout={onLayout}
      testID={testID}
      style={({ pressed }) => [
        styles.bindingButton,
        isTooled && styles.bindingButtonTooled,
        !isLabelled && styles.bindingButtonCompact,
        tooling,
        pressed && styles.pressed,
      ]}
    >
      {isTooled && isLabelled ? null : <Icon symbol={symbol} textStyle="subhead" color={tone} />}
      {isLabelled ? (
        <AppText variant="subhead" emphasized={isTooled} color={tone} numberOfLines={1}>
          {label}
        </AppText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dedication: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: spacing.xs,
  },
  head: {
    position: 'absolute',
    start: mushaf.sheetSide,
    end: mushaf.sheetSide,
    height: mushaf.headRow,
  },
  headRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
  },
  // The middle of the row: VoiceOver's heading, and the dedication when there is one.
  headTitle: { flex: 1, alignSelf: 'stretch', justifyContent: 'center' },
  headActions: { flexDirection: 'row' },
  glyph: {
    width: layout.touchTarget,
    height: layout.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: stateOpacity.pressed },
  mirrored: { transform: [{ scaleX: -1 }] },
  sizePanel: { flexDirection: 'row', alignItems: 'center', minHeight: glassControl },
  sizeButton: {
    minWidth: layout.touchTarget,
    minHeight: layout.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: stateOpacity.disabled },
  trackRoom: { width: sizeTrackWidth, height: layout.touchTarget, justifyContent: 'center' },
  trackRoomWide: { flex: 1, width: undefined },
  track: { height: spacing.xs, borderRadius: spacing.xs / 2 },
  trackFill: {
    position: 'absolute',
    start: 0,
    height: spacing.xs,
    borderRadius: spacing.xs / 2,
  },
  thumb: {
    position: 'absolute',
    width: sizeThumb,
    height: sizeThumb,
    borderRadius: sizeThumb / 2,
  },
  binding: {
    position: 'absolute',
    start: 0,
    end: 0,
    bottom: 0,
    borderTopWidth: mushaf.bindingRule,
  },
  bindingShadow: {
    position: 'absolute',
    start: 0,
    end: 0,
    top: -(mushaf.bindingShadow + mushaf.bindingRule),
    height: mushaf.bindingShadow,
  },
  bindingInnerRule: {
    position: 'absolute',
    start: mushaf.bindingInnerRuleInset,
    end: mushaf.bindingInnerRuleInset,
    top: mushaf.bindingInnerRuleTop,
    height: StyleSheet.hairlineWidth,
  },
  bindingRow: {
    minHeight: mushaf.bindingRow,
    justifyContent: 'center',
    paddingHorizontal: layout.screenMargin,
  },
  bindingPage: { ...StyleSheet.absoluteFill, justifyContent: 'center' },
  tools: { justifyContent: 'center' },
  bottomRow: { flexDirection: 'row', alignItems: 'center', gap: BOTTOM_BAR_GAP },
  // The counter grows to push the buttons to the trailing edge, and never shrinks: the count of
  // the day is never cut (D120).
  counter: {
    flexGrow: 1,
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },
  // Its content at its own width: what the bar measures to know whether the words of the buttons
  // fit beside it.
  counterContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s2 + spacing.s1 / 4,
  },
  // Own row at large text sizes, or when even the symbols leave no room; the buttons then share
  // the row below, on its trailing side.
  bottomRowStacked: { flexWrap: 'wrap', justifyContent: 'flex-end' },
  counterStacked: { flexBasis: '100%' },
  barButtons: { flexDirection: 'row', alignItems: 'center', flexShrink: 0, gap: BOTTOM_BAR_GAP },
  bindingButton: {
    flexShrink: 0,
    minHeight: layout.touchTarget,
    minWidth: layout.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s1 + spacing.s1 / 2,
    paddingHorizontal: spacing.s2,
  },
  bindingButtonTooled: {
    borderRadius: radius.full,
    paddingHorizontal: spacing.s4 + spacing.s1 / 2,
  },
  // The symbol alone, in a 48-point circle (D120).
  bindingButtonCompact: {
    width: glassBarButton,
    minHeight: glassBarButton,
    borderRadius: radius.full,
    paddingHorizontal: 0,
  },
});
