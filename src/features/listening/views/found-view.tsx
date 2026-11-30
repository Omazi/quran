import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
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
  motion,
  radius,
  spacing,
  useSafeInsets,
  type IconSymbol,
} from '@/ui';
import { deepChipColors, deepListeningShape } from '@/ui/listening-tokens';

import { DEEP_FOUND, DEEP_LISTENING, FOUND_MOTION } from '../config';
import { verseMarkText, type PassageWords } from '../passage-words';
import { WaterRosette } from '../rosette/water-rosette';
import { factWords } from '../understand/understand-words';
import type { UnderstandingModel } from '../understand/use-understanding';
import { useVerseTexts, type LoadVerseText } from '../use-verse-texts';
import { DeepStage, deepRosetteFrame, useStageSize } from './deep-stage';
import { ResultActions } from './result-layout';
import { WrittenVerse, verseTokens, wordDelays } from './written-verse';

const READ: IconSymbol = { ios: 'book', android: 'menu_book' };
const EASE_IN_OUT = Easing.bezier(...motion.curves.inOut);
const EASE_OUT = Easing.bezier(...motion.curves.out);
const DRAWER = Easing.bezier(...motion.curves.sheet);

export interface FoundViewProps {
  readonly passage: PassageWords;
  readonly loadVerseText: LoadVerseText;
  /** The surah's facts, from the mushaf's data (D56). */
  readonly understanding: UnderstandingModel;
  /** Opens the reader at the passage's first verse. */
  readonly onReadFrom: () => void;
  readonly onListenAgain: () => void;
  readonly onClose: () => void;
  readonly reducedMotion?: boolean;
}

/**
 * « Passage reconnu » on the deep water (D89; award mockup `listen-go`, from 0.7 to the end, and
 * `renders/listen-go-t1.jpg`). The rosette that listened rises and shrinks to a seal under the
 * bar while its lines turn to gold (0.5 s, ease-in-out); under it the verse writes itself in gold,
 * word after word, in the Quran's script, exactly as the data layer gives it; then its name
 * (« Al-Kahf, verset 10 »), where it is in the mushaf, three facts of the surah from the mushaf's
 * data; then two buttons: « Lire depuis le verset 10 » (the one prominent button, buttons.md ›
 * Style) and « Écouter à nouveau » in words. The success is felt and heard once, by the listening
 * itself (`playFeedback('found')`).
 *
 * VoiceOver hears « Passage reconnu : … » once (the screen announces it) and the verse as one
 * element, never word by word. Reduce Motion: the seal is in place at once, in gold, and the rest
 * fades in without moving (motion.md › Make motion optional).
 */
export function FoundView({
  passage,
  loadVerseText,
  understanding,
  onReadFrom,
  onListenAgain,
  onClose,
  reducedMotion = false,
}: FoundViewProps) {
  const { t } = useGenderedTranslation('listening');
  const insets = useSafeInsets();
  const { size, onLayout } = useStageSize();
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
  const listening = deepRosetteFrame(size.width, size.height);
  const boxHalf = (listening.radius * DEEP_LISTENING.box) / DEEP_LISTENING.units;
  const sealHalf = boxHalf * DEEP_FOUND.sealShare;
  const sealY = insets.top + deepListeningShape.barHeight + sealHalf;
  const rise = sealY - listening.cy;
  const wordsTop = sealY + sealHalf + spacing.s2;

  // 0: the rosette where it listened, in water; 1: the seal in its place, in gold.
  const sealed = useSharedValue(reducedMotion ? 1 : 0);
  const gold = useSharedValue(reducedMotion ? 1 : 0);
  const level = useSharedValue<number>(DEEP_LISTENING.foundLevel);
  const after = useSharedValue(0);
  const actions = useSharedValue(0);
  useEffect(() => {
    if (reducedMotion) return;
    sealed.set(withTiming(1, { duration: DEEP_FOUND.riseMs, easing: EASE_IN_OUT }));
    gold.set(withTiming(1, { duration: DEEP_FOUND.goldMs, easing: EASE_IN_OUT }));
  }, [reducedMotion, sealed, gold]);

  const writingMs =
    tokens === null || reducedMotion
      ? 0
      : DEEP_FOUND.wordsStartMs + (wordDelays(tokens.length).at(-1) ?? 0) + FOUND_MOTION.wordMs;
  // A verse that cannot be read (no file on this platform, an error) must not hold back the rest.
  const [hasWaited, setHasWaited] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setHasWaited(true), FOUND_MOTION.textWaitMs);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (tokens === null && isFontReady && !hasWaited) return;
    const metaAt = reducedMotion ? 0 : writingMs + DEEP_FOUND.metaAfterMs - FOUND_MOTION.wordMs;
    const duration = reducedMotion ? DEEP_FOUND.reducedMs : DEEP_FOUND.metaMs;
    after.set(withDelay(Math.max(0, metaAt), withTiming(1, { duration, easing: EASE_OUT })));
    actions.set(
      withDelay(
        Math.max(0, metaAt) + (reducedMotion ? 0 : DEEP_FOUND.metaAfterMs),
        withTiming(1, { duration, easing: DRAWER }),
      ),
    );
  }, [tokens, isFontReady, hasWaited, reducedMotion, writingMs, after, actions]);

  const sealStyle = useAnimatedStyle(() => {
    const k = sealed.get();
    return {
      transform: [{ translateY: rise * k }, { scale: 1 + (DEEP_FOUND.sealShare - 1) * k }],
    };
  });
  const metaStyle = useAnimatedStyle(() => ({
    opacity: after.get(),
    transform: [{ translateY: reducedMotion ? 0 : (1 - after.get()) * DEEP_FOUND.metaRise }],
  }));
  const actionsStyle = useAnimatedStyle(() => ({
    opacity: actions.get(),
    transform: [{ translateY: reducedMotion ? 0 : (1 - actions.get()) * DEEP_FOUND.actionsRise }],
  }));

  const facts = factWords(understanding.facts, t);
  const { verseCount, firstPage, lastPage } = understanding.facts;
  const chips = [
    { key: 'place', text: facts[0]?.value ?? '', spoken: facts[0] },
    { key: 'verses', text: t('found.facts.verses', { count: verseCount }), spoken: facts[1] },
    {
      key: 'pages',
      text:
        firstPage === lastPage
          ? t('found.facts.page', { page: firstPage })
          : t('found.facts.pages', { first: firstPage, last: lastPage }),
      spoken: facts[2],
    },
  ];

  return (
    <DeepStage
      title={t('found.title')}
      closeLabel={t('actions.close')}
      onClose={onClose}
      size={size}
      onLayout={onLayout}
      wordsTop={wordsTop}
      testID="listening-found"
      rosette={
        <Animated.View style={sealStyle}>
          <WaterRosette
            starRadius={listening.radius}
            level={level}
            found={gold}
            reducedMotion={reducedMotion}
            testID="still-rosette"
          />
        </Animated.View>
      }
      foot={
        <Animated.View style={actionsStyle}>
          <ResultActions
            primary={
              <ActionButton
                label={t('understand.readFrom', { verse: passage.firstVerse.verse })}
                symbol={READ}
                variant="onAction"
                onPress={onReadFrom}
                testID="listening-read-from"
              />
            }
            plain={
              <ActionButton
                label={t('actions.listenAgain')}
                variant="plain"
                fullWidth={false}
                onPress={onListenAgain}
                testID="listening-again"
              />
            }
          />
        </Animated.View>
      }
    >
      {
        // The verses only in the Quran font, never in another one (D19).
        tokens === null || !isFontReady ? null : (
          <WrittenVerse
            tokens={tokens}
            startMs={DEEP_FOUND.wordsStartMs}
            reducedMotion={reducedMotion}
            accessibilityLabel={verseLabel}
            variant="listenedVerse"
            tone="gold"
            testID="listening-verses"
          />
        )
      }
      <View style={styles.spring} />
      <Animated.View style={[styles.meta, metaStyle]}>
        <AppText
          variant="title1"
          color="onDeep"
          align="center"
          accessibilityRole="header"
          testID="listening-found-heading"
        >
          {passage.heading}
        </AppText>
        <AppText variant="subhead" color="onDeep2" align="center">
          {t('found.place', { page: passage.page, juz: passage.juz })}
        </AppText>
        {passage.continues ? (
          <AppText variant="footnote" color="onDeep2" align="center">
            {t('found.continues')}
          </AppText>
        ) : null}
        <View style={styles.facts}>
          {chips.map((chip) => (
            <View
              key={chip.key}
              accessible
              accessibilityLabel={
                chip.spoken === undefined
                  ? chip.text
                  : t('understand.facts.spoken', {
                      label: chip.spoken.label,
                      value: chip.spoken.value,
                    })
              }
              style={styles.chip}
              testID={`listening-fact-${chip.key}`}
            >
              <AppText variant="footnote" emphasized style={styles.chipText}>
                {chip.text}
              </AppText>
            </View>
          ))}
        </View>
      </Animated.View>
    </DeepStage>
  );
}

const styles = StyleSheet.create({
  // Between the verse and its name: the verse under the seal, the name resting on the buttons.
  spring: { flexGrow: 1, minHeight: spacing.lg },
  meta: { rowGap: spacing.xs },
  facts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.s2,
    marginTop: spacing.s3,
  },
  chip: {
    minHeight: deepListeningShape.chipHeight,
    paddingHorizontal: spacing.s3,
    borderRadius: radius.full,
    justifyContent: 'center',
    backgroundColor: deepChipColors.fill,
    borderColor: deepChipColors.edge,
    borderWidth: deepListeningShape.chipEdge,
  },
  chipText: { color: deepChipColors.ink },
});
