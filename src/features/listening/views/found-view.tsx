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
import { useVerseTexts, type LoadVerseText } from '../use-verse-texts';
import { WrittenVerse, verseTokens, wordDelays } from './written-verse';

const CLOSE: IconSymbol = { ios: 'xmark', android: 'close' };
/** "Écouter à nouveau" opens the microphone again: the microphone, not a play symbol. */
const LISTEN_AGAIN: IconSymbol = { ios: 'mic.fill', android: 'mic' };
const EASE_IN_OUT = Easing.bezier(...FOUND_MOTION.easeInOut);
const EASE_OUT = Easing.bezier(...FOUND_MOTION.easeOut);
const DRAWER = Easing.bezier(...FOUND_MOTION.drawer);

export interface FoundViewProps {
  readonly passage: PassageWords;
  readonly loadVerseText: LoadVerseText;
  readonly onOpenPage: (page: number) => void;
  readonly onListenAgain: () => void;
  readonly onClose: () => void;
  readonly reducedMotion?: boolean;
}

/**
 * "Passage found", v3 (award review, approved by the owner on 28 November 2026): no card. The
 * rosette that listened rises and becomes the seal of the passage; under it the verse writes
 * itself word after word in the Quran's script, the most characteristic thing of the screen
 * (frontend-design: open with what the subject has that nothing else has); then its name ("Al-Kahf,
 * verset 10"), where it is in the mushaf, and the one prominent button that says where it leads,
 * "Ouvrir à la page 294" (buttons.md › Style; ux-writing › precise labels), beside a round button
 * that listens again. It stays on the paper of the listening screen (D27, D29), so the rosette
 * does not jump from one world to another. VoiceOver hears "Passage reconnu : …" once (the screen
 * announces it) and the verse as one element, never word by word.
 */
export function FoundView({
  passage,
  loadVerseText,
  onOpenPage,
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
  const sealY = insets.top + layout.touchTarget + spacing.lg + sealRadius;
  const contentTop = sealY + sealRadius + spacing.lg;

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
        <View style={[styles.column, { paddingTop: contentTop, paddingBottom: insets.bottom }]}>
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
          <Animated.View style={[styles.actions, actionsStyle]}>
            <ActionButton
              label={t('found.open', { page: passage.page })}
              onPress={() => onOpenPage(passage.page)}
              grows
              testID="listening-open-page"
            />
            <ActionButton
              variant="tonal"
              symbol={LISTEN_AGAIN}
              accessibilityLabel={t('actions.listenAgain')}
              onPress={onListenAgain}
              fullWidth={false}
              testID="listening-again"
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
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: layout.screenMargin,
    paddingBottom: spacing.lg,
    gap: spacing.lg,
  },
  meta: { gap: spacing.xs },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: layout.controlGap,
    paddingHorizontal: layout.screenMargin,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
});
