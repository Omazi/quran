import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { quranRepository } from '@/data/quran';
import { splitVerseWords, type QuranRepository } from '@/domain/quran';
import { hardLetterSegments, type LatinWord } from '@/domain/transliteration';
// Deep import: the pure part of the reader's phonetics, without the reader's screens.
import {
  READS_ARABIC_ANSWERS,
  latinMemory,
  spellingSchemeOf,
  speechLanguageOf,
  type ReadsArabicAnswer,
} from '@/features/reader/phonetics';
import { isSupportedLanguage } from '@/i18n';
import {
  AppText,
  SkyGradient,
  StorySunLight,
  basmalaInkMetrics,
  Icon,
  fontFamily,
  layout as screenLayout,
  quranDisplayText,
  spacing,
  stateOpacity,
  useAppearance,
  useBackdropGradient,
  useColorValues,
  useElevation,
  useLatinGapBelowQuran,
  useQuranInkRoom,
  voiceStoryLayout as L,
  type IconSymbol,
} from '@/ui';

import { pageSlide } from '../paging';
import { introSkyColors, RETURN_SKY } from '../story-skies';
import { indicatorTop } from '../stage-layout';
import type { PageProps } from './page-props';

const TAP_SYMBOL: IconSymbol = { ios: 'hand.tap', android: 'touch_app' };
const CHECK_SYMBOL: IconSymbol = { ios: 'checkmark', android: 'check' };
const BASMALA = { surah: 1, verse: 1 } as const;
/** The answers' keys in the words of the page. */
const ANSWER_KEY: Readonly<Record<ReadsArabicAnswer, string>> = {
  yes: 'yes',
  'a-little': 'a-little',
  'not-yet': 'not-yet',
};
/** Sizes of the validated mockup (`.ob`): the card, the basmala, its Latin, the rows, the dots. */
const SIZES = {
  cardRadius: 30,
  frameInset: 9,
  frameRadius: 22,
  basmala: 28,
  basmalaLine: 1.9,
  latin: 15.5,
  listRadius: 24,
  row: 70,
  radio: 26,
  /** The card starts under the app's name, which the overlay draws (`.ob .pv`: 108 − 64). */
  cardBelowBrand: 44,
  cardHeight: 222,
} as const;

/** The basmala of the preview, as the data layer gives it; null until it is loaded. */
function useBasmala(repository: QuranRepository = quranRepository): string | null {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    let isCurrent = true;
    repository.getVerse('1:1', 'uthmani').then(
      (verse) => {
        if (isCurrent) setText(verse.text);
      },
      (error: unknown) => {
        console.error('The basmala could not be loaded for the question.', error);
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [repository]);
  return text;
}

/**
 * « Tu lis l'arabe ? » (D58; maquette phonétique, shot 06), the tenth of the eleven pages: a
 * preview of the reader on the paper of the page, the question, three answers in a list, and
 * where to change it later. The preview answers as the person chooses (onboarding.md › Teach
 * through interactivity): the Latin line under the basmala for "Pas encore"; for "Un peu", a tap
 * on a word shows its Latin; the Arabic alone for "Oui". The answer applies at once; nothing is
 * chosen before the person answers, and the reader then shows the Arabic alone. Its own sky: the
 * page slides over the friends' stage and hides it.
 */
export function ReadsArabicPage({ page, index, position, layout, model, actions }: PageProps) {
  const { t, i18n } = useTranslation('onboarding');
  const values = useColorValues();
  const appearance = useAppearance();
  const cardShadow = useElevation('card');
  const paper = useBackdropGradient('readerPage');
  const basmala = useBasmala();
  // The Latin starts under the lowest ink of the basmala, with a gap; the Arabic keeps its frame.
  const basmalaRoom = useQuranInkRoom(SIZES.basmala, SIZES.basmala * SIZES.basmalaLine);
  const latinGap = useLatinGapBelowQuran(
    SIZES.basmala,
    SIZES.basmala * SIZES.basmalaLine,
    basmalaInkMetrics,
  );
  const [tapped, setTapped] = useState<number | null>(null);
  const scheme = spellingSchemeOf(isSupportedLanguage(i18n.language) ? i18n.language : 'en');
  const answer = model.readsArabic;
  const fade = useAnimatedStyle(() => ({
    opacity: pageSlide(position.get(), index, 0, false, true).opacity,
  }));
  let latin: readonly LatinWord[] = [];
  try {
    latin = basmala === null ? [] : latinMemory.wordsOf(BASMALA, basmala, scheme);
  } catch (error) {
    console.error('No phonetics for the basmala.', error);
  }
  const words = basmala === null ? [] : splitVerseWords(basmala);
  const showsLine = answer === null || answer === 'not-yet';
  const showsTap = answer === 'a-little';
  const top = paper[0]?.[1];
  const bottom = paper[paper.length - 1]?.[1];
  const hard = (text: string) =>
    hardLetterSegments(text).map((segment, part) =>
      segment.isHard ? (
        <Text key={part} style={{ color: values.phoneticHard }}>
          {segment.text}
        </Text>
      ) : (
        segment.text
      ),
    );
  return (
    <Animated.View style={[StyleSheet.absoluteFill, fade]} testID="onboarding-reads-arabic">
      {/* The morning the presentation comes back to, with its sun (D98: « une seule lumière »):
          opaque, it hides the friends' stage this page slides over. */}
      <SkyGradient {...introSkyColors(RETURN_SKY, appearance)} />
      <StorySunLight
        name={RETURN_SKY}
        width={layout.width}
        height={layout.height}
        testID="onboarding-reads-arabic-sun"
      />
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: layout.brandTop + SIZES.cardBelowBrand,
            minHeight: indicatorTop(layout),
          },
        ]}
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: bottom,
              backgroundImage: `linear-gradient(180deg, ${top}, ${bottom})`,
              boxShadow: cardShadow,
            },
          ]}
          accessible={false}
        >
          <View
            pointerEvents="none"
            style={[styles.frame, { borderColor: `${values.ornamentLine}47` }]}
          />
          <View style={styles.cardHead}>
            <AppText variant="footnote" color="inkSecondary">
              {t('readsArabic.preview')}
            </AppText>
            <AppText variant="footnoteEmphasized" color="ornament">
              {t('readsArabic.previewVerse')}
            </AppText>
          </View>
          <Text
            accessibilityLanguage="ar"
            testID="onboarding-preview-arabic"
            style={[
              styles.basmala,
              { color: values.ink },
              basmalaRoom,
              { marginTop: spacing.lg + basmalaRoom.marginTop },
            ]}
          >
            {words.map((word, wordIndex) => (
              <Text key={wordIndex}>
                {wordIndex === 0 ? null : ' '}
                <Text
                  onPress={showsTap ? () => setTapped(wordIndex) : undefined}
                  suppressHighlighting
                  style={
                    showsTap && tapped === wordIndex
                      ? { backgroundColor: values.followCurrentBack }
                      : undefined
                  }
                >
                  {quranDisplayText(word)}
                </Text>
              </Text>
            ))}
          </Text>
          <Text
            accessibilityLanguage={speechLanguageOf(scheme)}
            testID="onboarding-preview-latin"
            style={[styles.latin, { color: values.phoneticInk, marginTop: latinGap }]}
          >
            {showsLine ? hard(latin.map((word) => word.text).join(' ')) : null}
            {showsTap && tapped !== null ? hard(latin[tapped]?.text ?? '') : null}
          </Text>
          <View style={styles.tapHint}>
            {showsTap || answer === null ? (
              <>
                <Icon symbol={TAP_SYMBOL} textStyle="footnote" color="inkSecondary" />
                <AppText variant="footnote" color="inkSecondary">
                  {t('readsArabic.tapHint')}
                </AppText>
              </>
            ) : null}
          </View>
        </View>
        <AppText
          variant="largeTitle"
          color="heading"
          accessibilityRole="header"
          style={styles.title}
        >
          {t(page.title)}
        </AppText>
        {/* On a sky of the day, the sky's deeper ink (story-skies.ts: 4.5:1 on every sky). */}
        <AppText variant="subhead" color="skyBody" style={styles.lead}>
          {t(page.text)}
        </AppText>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel={t(page.title)}
          style={[styles.list, { backgroundColor: values.glassTonal, boxShadow: cardShadow }]}
        >
          {READS_ARABIC_ANSWERS.map((choice, choiceIndex) => (
            <AnswerRow
              key={choice}
              answer={choice}
              isChosen={answer === choice}
              hasDivider={choiceIndex > 0}
              onPress={() => actions.chooseReadsArabic(choice)}
            />
          ))}
        </View>
        <AppText variant="footnote" color="skyBody" align="center" style={styles.foot}>
          {t('readsArabic.foot')}
        </AppText>
      </ScrollView>
    </Animated.View>
  );
}

function AnswerRow({
  answer,
  isChosen,
  hasDivider,
  onPress,
}: {
  answer: ReadsArabicAnswer;
  isChosen: boolean;
  hasDivider: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation('onboarding');
  const values = useColorValues();
  const title = t(`readsArabic.answers.${ANSWER_KEY[answer]}.title`);
  const detail = t(`readsArabic.answers.${ANSWER_KEY[answer]}.detail`);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: isChosen }}
      accessibilityLabel={`${title}, ${detail}`}
      onPress={onPress}
      testID={`onboarding-reads-arabic-${answer}`}
      style={({ pressed }) => [
        styles.row,
        isChosen && { backgroundColor: values.actionTonal },
        pressed && styles.pressed,
      ]}
    >
      {hasDivider ? (
        <View style={[styles.divider, { backgroundColor: values.glassDivider }]} />
      ) : null}
      <View style={styles.rowText}>
        <AppText variant="headline" color="heading">
          {title}
        </AppText>
        <AppText variant="footnote" color="muted">
          {detail}
        </AppText>
      </View>
      <View
        style={[
          styles.radio,
          isChosen
            ? { backgroundColor: values.action, borderColor: values.action }
            : { borderColor: values.pageDot },
        ]}
      >
        {isChosen ? <Icon symbol={CHECK_SYMBOL} textStyle="footnote" color="onAction" /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: L.margin - spacing.xs, paddingBottom: spacing.xl },
  card: {
    minHeight: SIZES.cardHeight,
    borderRadius: SIZES.cardRadius,
    // The words keep a clear margin inside the gold frame (9 points in): 16 points of air
    // between the frame and the text on every side, so nothing touches the line.
    paddingHorizontal: SIZES.frameInset + spacing.md,
    paddingTop: SIZES.frameInset + spacing.md - 2,
    paddingBottom: SIZES.frameInset + spacing.sm + 2,
    overflow: 'hidden',
  },
  frame: {
    position: 'absolute',
    top: SIZES.frameInset,
    bottom: SIZES.frameInset,
    start: SIZES.frameInset,
    end: SIZES.frameInset,
    borderRadius: SIZES.frameRadius,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between' },
  basmala: {
    marginTop: spacing.lg,
    fontFamily: fontFamily.quran,
    fontSize: SIZES.basmala,
    lineHeight: SIZES.basmala * SIZES.basmalaLine,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  latin: {
    fontSize: SIZES.latin,
    lineHeight: SIZES.latin * 1.5,
    minHeight: SIZES.latin * 1.5,
    textAlign: 'center',
    writingDirection: 'ltr',
  },
  tapHint: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.xs + 2,
    // At the foot of the card (`.pv .tap`, 18 points from its bottom).
    marginTop: 'auto',
    paddingTop: spacing.md,
    minHeight: screenLayout.outlineWidth + spacing.md,
  },
  title: { marginTop: spacing.xl + spacing.xs, paddingHorizontal: spacing.xs },
  lead: { marginTop: spacing.sm, paddingHorizontal: spacing.xs },
  list: { marginTop: spacing.lg, borderRadius: SIZES.listRadius, overflow: 'hidden' },
  row: {
    minHeight: SIZES.row,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md - 2,
    paddingHorizontal: spacing.md + 2,
  },
  divider: {
    position: 'absolute',
    top: 0,
    start: spacing.md + 2,
    end: 0,
    height: StyleSheet.hairlineWidth,
  },
  rowText: { flex: 1, gap: 3 },
  radio: {
    width: SIZES.radio,
    height: SIZES.radio,
    borderRadius: SIZES.radio / 2,
    borderWidth: 1.6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  foot: { marginTop: spacing.lg, paddingHorizontal: spacing.sm },
  pressed: { opacity: stateOpacity.pressed },
});
