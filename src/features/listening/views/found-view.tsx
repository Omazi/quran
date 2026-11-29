import { useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import type { UnderstandingTopic } from '@/domain/understanding';
import { useGenderedTranslation } from '@/features/gender';
import { useQuranFont } from '@/features/reader';
import {
  ActionButton,
  AppText,
  layout,
  Screen,
  spacing,
  useSafeInsets,
  type IconSymbol,
} from '@/ui';

import { FOUND_MOTION } from '../config';
import { verseMarkText, type PassageWords } from '../passage-words';
import { rosetteFrame } from '../rosette/rosette-geometry';
import { StillRosette } from '../rosette/still-rosette';
import { UnderstandSheet } from '../understand/understand-sheet';
import type { UnderstandingModel } from '../understand/use-understanding';
import { useVerseTexts, type LoadVerseText } from '../use-verse-texts';
import { ScrollEdgeFade } from './result-layout';
import { WrittenVerse, verseTokens, wordDelays } from './written-verse';

const CLOSE: IconSymbol = { ios: 'xmark', android: 'close' };
const EASE_IN_OUT = Easing.bezier(...FOUND_MOTION.easeInOut);
const EASE_OUT = Easing.bezier(...FOUND_MOTION.easeOut);
const DRAWER = Easing.bezier(...FOUND_MOTION.drawer);

export interface FoundViewProps {
  readonly passage: PassageWords;
  readonly loadVerseText: LoadVerseText;
  /** The surah's facts and what each topic may show (D56). */
  readonly understanding: UnderstandingModel;
  /** Opens the reader at the passage's first verse. */
  readonly onReadFrom: () => void;
  /** Opens the reader at the surah's first verse. */
  readonly onReadSurah: () => void;
  readonly onOpenTopic: (topic: UnderstandingTopic) => void;
  readonly onOpenSources: () => void;
  readonly onListenAgain: () => void;
  readonly onClose: () => void;
  readonly reducedMotion?: boolean;
}

/**
 * "Passage found", v3 (award review, approved by the owner on 28 November 2026): no card. The
 * rosette that listened rises and becomes the seal of the passage; under it the verse writes
 * itself word after word in the Quran's script, the most characteristic thing of the screen
 * (frontend-design: open with what the subject has that nothing else has); then its name ("Al-Kahf,
 * verset 10") and where it is in the mushaf. Then, "Comprendre ce passage" (maquette du 28
 * novembre 2026, D56): the sheet of the surah rises with its four ways on (`UnderstandSheet`). It
 * stays on the paper of the listening screen (D27, D29; SKILLS.md, deviations 185 and 202), so the
 * rosette does not jump from one world to another. VoiceOver hears "Passage reconnu : …" once (the
 * screen announces it) and the verse as one element, never word by word.
 */
export function FoundView({
  passage,
  loadVerseText,
  understanding,
  onReadFrom,
  onReadSurah,
  onOpenTopic,
  onOpenSources,
  onListenAgain,
  onClose,
  reducedMotion = false,
}: FoundViewProps) {
  const { t } = useGenderedTranslation('listening');
  const insets = useSafeInsets();
  const window = useWindowDimensions();
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const screen = size ?? window;
  const texts = useVerseTexts(passage.shownVerses, loadVerseText);
  const isFontReady = useQuranFont() === 'ready';
  const tokens = useMemo(
    () =>
      texts === null || texts.length !== passage.shownVerses.length
        ? null
        : verseTokens(
            passage.shownVerses.map((verse, index) => ({
              text: texts[index] ?? '',
              mark: verseMarkText(verse.verse),
            })),
          ),
    [texts, passage.shownVerses],
  );
  // What VoiceOver says: the verses as stored, each with its end mark, as the reader writes them.
  const verseLabel =
    texts === null
      ? ''
      : passage.shownVerses
          .map((verse, index) => `${texts[index] ?? ''} ${verseMarkText(verse.verse)}`)
          .join(' ');

  // Where the listening rosette was, and where the seal rests: under the bar, centred.
  const listening = rosetteFrame(screen.width, screen.height);
  const sealRadius = listening.radius * FOUND_MOTION.sealScale;
  // The mockup of "Comprendre ce passage" (D56): the seal just under the bar, the verse just under
  // the seal, so that the sheet has its room.
  const sealY = insets.top + layout.touchTarget + spacing.sm + sealRadius;
  const contentTop = sealY + sealRadius + spacing.xs;

  // 0: the rosette where it listened; 1: the seal in its place.
  const sealed = useSharedValue(reducedMotion ? 1 : 0);
  const after = useSharedValue(0);
  const actions = useSharedValue(0);
  const writingMs =
    tokens === null || reducedMotion
      ? 0
      : FOUND_MOTION.wordsStartMs + (wordDelays(tokens.length).at(-1) ?? 0) + FOUND_MOTION.wordMs;
  useEffect(() => {
    if (!reducedMotion) {
      sealed.set(withTiming(1, { duration: FOUND_MOTION.sealMs, easing: EASE_IN_OUT }));
    }
  }, [reducedMotion, sealed]);
  // A verse that cannot be read (no file on this platform, an error) must not hold back the rest.
  const [hasWaited, setHasWaited] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setHasWaited(true), FOUND_MOTION.textWaitMs);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (tokens === null && isFontReady && !hasWaited) return;
    const { metaAfterMs, metaMs, actionsDelayMs, actionsMs, reducedMs } = FOUND_MOTION;
    const metaAt = reducedMotion ? 0 : writingMs + metaAfterMs - FOUND_MOTION.wordMs;
    after.set(
      withDelay(
        Math.max(0, metaAt),
        withTiming(1, { duration: reducedMotion ? reducedMs : metaMs, easing: EASE_OUT }),
      ),
    );
    actions.set(
      withDelay(
        Math.max(0, metaAt) + (reducedMotion ? 0 : actionsDelayMs),
        withTiming(1, { duration: reducedMotion ? reducedMs : actionsMs, easing: DRAWER }),
      ),
    );
  }, [tokens, isFontReady, hasWaited, reducedMotion, writingMs, after, actions]);

  const rise = listening.cy - sealY;
  const bigStyle = useAnimatedStyle(() => {
    const k = sealed.get();
    return {
      opacity: 1 - k,
      transform: [{ translateY: -rise * k }, { scale: 1 + (FOUND_MOTION.sealScale - 1) * k }],
    };
  });
  const sealStyle = useAnimatedStyle(() => {
    const k = sealed.get();
    return {
      opacity: k,
      transform: [
        { translateY: rise * (1 - k) },
        { scale: 1 / FOUND_MOTION.sealScale + (1 - 1 / FOUND_MOTION.sealScale) * k },
      ],
    };
  });
  const metaStyle = useAnimatedStyle(() => ({
    opacity: after.get(),
    transform: [{ translateY: reducedMotion ? 0 : (1 - after.get()) * FOUND_MOTION.metaRise }],
  }));
  const actionsStyle = useAnimatedStyle(() => ({
    opacity: actions.get(),
    transform: [{ translateY: reducedMotion ? 0 : (1 - actions.get()) * FOUND_MOTION.actionsRise }],
  }));

  const onLayout = ({ nativeEvent }: LayoutChangeEvent) =>
    setSize({ width: nativeEvent.layout.width, height: nativeEvent.layout.height });

  return (
    <Screen background="paper" edges={[]} testID="listening-found">
      <View style={styles.fill} onLayout={onLayout}>
        <Animated.View
          pointerEvents="none"
          style={[styles.rosette, { top: listening.cy }, bigStyle]}
        >
          <View style={styles.centred}>
            <StillRosette radius={listening.radius} />
          </View>
        </Animated.View>
        <Animated.View pointerEvents="none" style={[styles.rosette, { top: sealY }, sealStyle]}>
          <View style={styles.centred}>
            <StillRosette radius={sealRadius} testID="still-rosette" />
          </View>
        </Animated.View>
        <View style={[styles.bar, { top: insets.top }]}>
          <ActionButton
            variant="glass"
            symbol={CLOSE}
            accessibilityLabel={t('actions.close')}
            onPress={onClose}
            fullWidth={false}
            isCompact
            testID="listening-close"
          />
          <AppText variant="headline" color="ink" align="center" style={styles.barTitle}>
            {t('found.screenTitle')}
          </AppText>
          <View style={styles.barBalance} />
        </View>
        <View style={[styles.column, { paddingTop: contentTop }]}>
          <View style={styles.fill}>
            <ScrollView
              style={styles.fill}
              contentContainerStyle={styles.content}
              alwaysBounceVertical={false}
            >
              {
                // The verses only in the Quran font, never in another one (D19).
                tokens === null || !isFontReady ? null : (
                  <WrittenVerse
                    tokens={tokens}
                    startMs={FOUND_MOTION.wordsStartMs}
                    reducedMotion={reducedMotion}
                    accessibilityLabel={verseLabel}
                    testID="listening-verses"
                  />
                )
              }
              <Animated.View style={[styles.meta, metaStyle]}>
                <AppText
                  variant="title1"
                  color="ink"
                  align="center"
                  accessibilityRole="header"
                  testID="listening-found-heading"
                >
                  {passage.heading}
                </AppText>
                <AppText variant="subhead" color="inkSecondary" align="center">
                  {t('found.place', { page: passage.page, juz: passage.juz })}
                </AppText>
                {passage.continues ? (
                  <AppText variant="footnote" color="inkSecondary" align="center">
                    {t('found.continues')}
                  </AppText>
                ) : null}
              </Animated.View>
            </ScrollView>
            {/* A long passage dissolves into the sheet instead of being sliced by it. */}
            <ScrollEdgeFade />
          </View>
          <Animated.View style={actionsStyle}>
            <UnderstandSheet
              model={understanding}
              verse={passage.firstVerse.verse}
              maxHeight={screen.height * FOUND_MOTION.sheetMaxShare}
              bottomInset={insets.bottom + spacing.sm}
              onReadFrom={onReadFrom}
              onReadSurah={onReadSurah}
              onListenAgain={onListenAgain}
              onOpenTopic={onOpenTopic}
              onOpenSources={onOpenSources}
            />
          </Animated.View>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // A layer whose top is the rosette's centre: the drawing is centred on it.
  rosette: { position: 'absolute', start: 0, end: 0, height: 0, overflow: 'visible' },
  centred: { alignItems: 'center', justifyContent: 'center', height: 0, overflow: 'visible' },
  bar: {
    position: 'absolute',
    start: layout.screenMargin,
    end: layout.screenMargin,
    minHeight: layout.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: spacing.sm,
  },
  barTitle: { flex: 1 },
  barBalance: { width: layout.touchTarget },
  column: { flex: 1 },
  // The verse and its name rest on the sheet (the mockup's `.vblock`, `justify-content: flex-end`).
  content: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: layout.screenMargin,
    // Clear of the fade, so that the page line rests in full view.
    paddingBottom: spacing.xl,
    gap: spacing.sm,
  },
  meta: { gap: spacing.xs / 2 },
});
