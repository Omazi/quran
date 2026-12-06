import { useRef, useState, type ComponentRef } from 'react';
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
  EdgeVeil,
  Icon,
  ProgressRing,
  getWritingDirection,
  layout,
  motion,
  readerShapes,
  spacing,
  stateOpacity,
  useBackdropGradient,
  useColors,
  useElevation,
  useReducedMotion,
  type IconSymbol,
  ltrFigure,
} from '@/ui';

import { BOTTOM_BAR_GAP, useBottomBarFit } from './bottom-bar-fit';
import { READER_CONFIG } from './config';
import { ReaderGlass } from './reader-glass';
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
const WATER_SYMBOL: IconSymbol = { ios: 'drop.fill', android: 'water_drop' };

const {
  glassControl,
  glassBarHeight,
  glassBarPadding,
  glassBarButton,
  glassSideInset,
  sizeTrackWidth,
  sizeThumb,
  barsAway,
} = readerShapes;
const CAPSULE = glassBarButton / 2;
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

interface GlassButtonProps {
  symbol: IconSymbol;
  label: string;
  onPress: () => void;
  isSelected?: boolean;
  /** Mirrors the symbol in Arabic outside iOS: only for symbols of reading order. */
  followsReadingOrder?: boolean;
  /** Drawn inside a group of glass: no glass of its own. */
  isGrouped?: boolean;
  symbolTestID?: string;
  testID: string;
}

/**
 * A round glass button of the reader's top controls (maquette-wow, `.rd-top`): 44 points, the
 * touch target itself (buttons.md › Best practices), an SF Symbol in ink without border
 * (toolbars.md › Prefer system-provided symbols without borders) and a label for VoiceOver. The
 * symbols of reading order take their right-to-left form in Arabic (right-to-left.md › Interface
 * icons): SF Symbols does it on iOS, Material Symbols are mirrored here.
 */
function GlassButton({
  symbol,
  label,
  onPress,
  isSelected,
  followsReadingOrder = false,
  isGrouped = false,
  symbolTestID,
  testID,
}: GlassButtonProps) {
  const isMirrored =
    followsReadingOrder && Platform.OS !== 'ios' && getWritingDirection() === 'rtl';
  const content = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={isSelected === undefined ? undefined : { selected: isSelected }}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.glassButton, pressed && styles.pressed]}
    >
      <View style={isMirrored ? styles.mirrored : undefined}>
        <Icon symbol={symbol} textStyle="body" color="ink" testID={symbolTestID} />
      </View>
    </Pressable>
  );
  if (isGrouped) return content;
  return <ReaderGlass>{content}</ReaderGlass>;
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
  top: number;
  onBack: () => void;
  onToggleBookmark: () => void;
  onToggleTextSize: () => void;
  /** « Pour Abdallah »: a dedicated reading (D59) names its person under the surah. */
  dedication?: string;
}

/** The emblem of a dedicated reading (« Lire pour un défunt »: the mockup's drop). */
const DEDICATION_SYMBOL: IconSymbol = { ios: 'drop', android: 'water_drop' };

/**
 * The reader's top controls (maquette-wow, shots 14 to 16): on the leading edge the back button;
 * in the middle, the glass title pill, the surah and the page being read ("Al-Kahf", "page 293");
 * on the trailing edge, one group of glass for the page's actions, the bookmark (filled when the
 * page has one) and the text size (toolbars.md › Item groupings: leading navigation, a title,
 * trailing actions; at most three groups). They float over the text in Liquid Glass
 * (liquid-glass.md › Where the material belongs), hide and come back with a tap on the page
 * (toolbars.md › Consider temporarily hiding toolbars) and keep their place.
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
  return (
    <Animated.View
      testID="reader-header"
      {...visibility(isVisible)}
      style={[styles.topBar, { top }, stepAside(isVisible, -barsAway, isMotionReduced)]}
    >
      <GlassButton
        symbol={BACK_SYMBOL}
        label={t('bar.back')}
        onPress={onBack}
        followsReadingOrder
        testID="reader-back"
      />
      <View style={styles.titleRoom} pointerEvents="none">
        <ReaderGlass style={styles.titlePill}>
          <View
            accessible
            accessibilityRole="header"
            accessibilityLabel={
              dedication === undefined
                ? t('bar.titleSpoken', { surah: name, juz, hizb, page })
                : `${t('bar.titleSpoken', { surah: name, juz, hizb, page })}. ${dedication}`
            }
            style={styles.titleText}
          >
            <AppText variant="pillTitle" color="ink" align="center" numberOfLines={1}>
              {name}
            </AppText>
            {dedication === undefined ? (
              <AppText variant="footnote" color="inkSecondary" align="center" numberOfLines={1}>
                {t('bar.page', { page })}
              </AppText>
            ) : (
              <View style={styles.dedication} testID="reader-dedication">
                <Icon symbol={DEDICATION_SYMBOL} textStyle="footnote" color="ornament" />
                <AppText variant="footnote" color="ornament" numberOfLines={1}>
                  {dedication}
                </AppText>
              </View>
            )}
          </View>
        </ReaderGlass>
      </View>
      <ReaderGlass style={styles.group}>
        <GlassButton
          symbol={isBookmarked ? BOOKMARK_FILLED_SYMBOL : BOOKMARK_SYMBOL}
          label={t('bar.bookmark')}
          onPress={onToggleBookmark}
          isSelected={isBookmarked}
          isGrouped
          symbolTestID={
            isBookmarked ? 'reader-bookmark-symbol-filled' : 'reader-bookmark-symbol-empty'
          }
          testID="reader-bookmark"
        />
        <GlassButton
          symbol={TEXT_SIZE_SYMBOL}
          label={t('textSize.label')}
          onPress={onToggleTextSize}
          isSelected={isTextSizeOpen}
          isGrouped
          testID="reader-text-size"
        />
      </ReaderGlass>
    </Animated.View>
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

export interface ReaderBottomBarProps {
  isVisible: boolean;
  bottom: number;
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
   * How far the middle of « Réciter » is from the bar's trailing edge: where the bubble on
   * « Réciter » points (D120). « Réciter » is the last piece of the bar, in both directions.
   */
  onReciteCenterFromEnd?: (distance: number) => void;
}

/**
 * The reader's bottom bar, one capsule of glass (refonte 6.2 to 6.4, owner's answer 5: the two
 * actions named): on the leading side the water given today, a ring of water around the drop and
 * « 3 sur 5 » over « pages », two lines (audit A à Z, défaut 24; the counter is one VoiceOver
 * element that says the whole sentence, « Arrosage du jour : 3 pages sur 5 », voiceover.md ›
 * Navigation: grouped); on the trailing side « Écouter » (when a reciter can be heard) and
 * « Réciter », the green capsule that follows the recitation, the one coloured control of the
 * screen (buttons.md › Content: text when a short label communicates more clearly than an icon;
 * liquid-glass.md › Color on glass: color the background of the primary action, not its symbol).
 * The script choice moved to the « Aa » panel (refonte 6.5). In Arabic the row is mirrored
 * (right-to-left.md › Flip controls that help people navigate).
 */
export function ReaderBottomBar({
  isVisible,
  bottom,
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
  const colors = useColors();
  // With very large text the counter takes its own row above the two buttons: nothing is cut.
  const { fontScale } = useWindowDimensions();
  const isTextLarge = fontScale >= READER_CONFIG.stackBarFontScale;
  const reciteLabel = t('bar.recite');
  const reciterLabel = onListenToReciter === undefined ? '' : t('bar.reciter');
  // The count of the day is never cut: on a narrow iPhone the buttons keep their symbol alone
  // (D120; toolbars.md › Best practices), then the counter takes its own row.
  const { fit, onRowLayout, onCounterLayout, onButtonsLayout } = useBottomBarFit({
    buttonCount: onListenToReciter === undefined ? 1 : 2,
    isTextLarge,
    labelsKey: `${reciterLabel}|${reciteLabel}|${fontScale}`,
  });
  const { isStacked, areButtonsLabelled } = fit;
  const pageStops = useBackdropGradient('readerPage');
  const pageFoot = pageStops[pageStops.length - 1]?.[1];
  return (
    <Animated.View
      testID="reader-bottom-bar"
      {...visibility(isVisible)}
      onLayout={onLayout}
      style={[styles.bottomRoom, { bottom }, stepAside(isVisible, barsAway, isMotionReduced)]}
    >
      {/* The text dies out on the page before it passes under the bar, down to the bottom of the
          screen; it leaves with the bar (D106, audit 27; `EdgeVeil`). */}
      {pageFoot === undefined ? null : (
        <EdgeVeil
          bar="readerBar"
          color={pageFoot}
          style={{ bottom: -bottom }}
          testID="reader-bar-veil"
        />
      )}
      <ReaderGlass style={styles.bottomBar}>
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
                  size="small"
                  tone="water"
                  accessibilityLabel={t('today.caption')}
                  accessibilityValue={t('today.spoken', { count: todayPages, goal: goalPages })}
                  testID="reader-today-ring"
                >
                  <Icon symbol={WATER_SYMBOL} textStyle="footnote" tint={colors.water} />
                </ProgressRing>
              </View>
              <View style={styles.counterWords}>
                {/* The count and « sur 5 » share a baseline (on the iPhone a drop in a row of
                baselines hung 14 points low, so the drop lives in the ring). The row follows the
                language now that the goal is words, « 3 من 5 » reading from the right in Arabic;
                the count itself stays a left-to-right figure. */}
                <View style={styles.figures} testID="reader-today-figures">
                  {/* The new number fades in when a drop lands; with Reduce Motion too, a fade being no
                  movement (apple-design › Reduced motion: gentler, not none; D65). Reanimated
                  would skip it under the system setting unless told otherwise. */}
                  <Animated.View
                    key={todayPages}
                    entering={
                      isMotionReduced
                        ? FadeIn.duration(READER_CONFIG.counterMs).reduceMotion(ReduceMotion.Never)
                        : FadeIn.duration(READER_CONFIG.counterMs)
                    }
                  >
                    <AppText
                      variant="subhead"
                      emphasized
                      color="ink"
                      style={ltrFigure}
                      testID="reader-today-count"
                    >
                      {todayPages}
                    </AppText>
                  </Animated.View>
                  <AppText variant="subhead" emphasized color="ink">
                    {t('today.goal', { goal: goalPages })}
                  </AppText>
                </View>
                {/* One short word, « pages », on one line (audit A à Z, défaut 24: « pages du / jour »
                took three lines); the whole sentence is the group's label. */}
                <AppText variant="caption" color="ink2" numberOfLines={1}>
                  {t('today.caption')}
                </AppText>
              </View>
            </View>
          </View>
          <View onLayout={onButtonsLayout} style={styles.barButtons} testID="reader-bar-buttons">
            {onListenToReciter === undefined ? null : (
              <BarButton
                symbol={HEADPHONES_SYMBOL}
                label={reciterLabel}
                isLabelled={areButtonsLabelled}
                accessibilityLabel={t('bar.reciterSpoken')}
                accessibilityHint={
                  isReciterReady ? t('bar.reciterHintReady') : t('bar.reciterHint')
                }
                isPrimary={false}
                onPress={onListenToReciter}
                testID="reader-listen-reciter"
              />
            )}
            <BarButton
              symbol={MICROPHONE_SYMBOL}
              label={reciteLabel}
              isLabelled={areButtonsLabelled}
              accessibilityLabel={t('bar.listen')}
              isPrimary
              onPress={onListen}
              onLayout={(event) =>
                onReciteCenterFromEnd?.(glassBarPadding + event.nativeEvent.layout.width / 2)
              }
              testID="reader-listen"
            />
          </View>
        </View>
      </ReaderGlass>
    </Animated.View>
  );
}

/**
 * A named capsule of the bottom bar (refonte, `.btn-s`): 44 points, a symbol and its word. The
 * primary one is filled with the action green; the other sits in the glass well (buttons.md ›
 * Style: style, not size, tells the preferred choice). Where the bar is too narrow for the words
 * (D120), a 48-point circle with the symbol alone; VoiceOver hears the same name (buttons.md ›
 * Content: a symbol, a text label, or both).
 */
function BarButton({
  symbol,
  label,
  isLabelled,
  accessibilityLabel,
  accessibilityHint,
  isPrimary,
  onPress,
  onLayout,
  testID,
}: {
  symbol: IconSymbol;
  label: string;
  isLabelled: boolean;
  accessibilityLabel: string;
  accessibilityHint?: string;
  isPrimary: boolean;
  onPress: () => void;
  onLayout?: (event: LayoutChangeEvent) => void;
  testID: string;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      onLayout={onLayout}
      testID={testID}
      style={({ pressed }) => [
        styles.barButton,
        !isLabelled && styles.barButtonCompact,
        { backgroundColor: isPrimary ? colors.action : colors.glassWell },
        pressed && styles.pressed,
      ]}
    >
      <Icon symbol={symbol} textStyle="callout" color={isPrimary ? 'onAction' : 'glassInk'} />
      {isLabelled ? (
        <AppText variant="headline" color={isPrimary ? 'onAction' : 'glassInk'} numberOfLines={1}>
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
  topBar: {
    position: 'absolute',
    start: glassSideInset,
    end: glassSideInset,
    minHeight: glassControl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  // The title stays in the middle of the screen whatever the widths of the two edges.
  titleRoom: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: glassControl * 2 + spacing.sm,
  },
  titlePill: { minHeight: glassControl, justifyContent: 'center', maxWidth: '100%' },
  titleText: { paddingHorizontal: spacing.md + spacing.xs / 2, paddingVertical: spacing.xs / 2 },
  group: { flexDirection: 'row' },
  glassButton: {
    width: glassControl,
    height: glassControl,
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
  bottomRoom: {
    position: 'absolute',
    start: 0,
    end: 0,
    paddingHorizontal: glassSideInset,
  },
  bottomBar: {
    minHeight: glassBarHeight,
    justifyContent: 'center',
    padding: glassBarPadding,
  },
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
    gap: spacing.s2 + spacing.s1 / 2,
    paddingStart: spacing.s1 / 2,
  },
  // Own row at large text sizes, or when even the symbols leave no room; the buttons then share
  // the row below, on its trailing side.
  bottomRowStacked: { flexWrap: 'wrap', justifyContent: 'flex-end' },
  counterStacked: { flexBasis: '100%' },
  counterWords: { flexShrink: 0 },
  barButtons: { flexDirection: 'row', flexShrink: 0, gap: BOTTOM_BAR_GAP },
  figures: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.s1 },
  barButton: {
    flexShrink: 0,
    minHeight: glassBarButton,
    minWidth: glassBarButton,
    borderRadius: CAPSULE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s1 + spacing.s1 / 2,
    paddingHorizontal: spacing.s3 + spacing.s1 / 2,
  },
  barButtonCompact: { width: glassBarButton, paddingHorizontal: 0 },
});
