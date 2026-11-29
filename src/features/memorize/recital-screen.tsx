import { useEffect, useMemo, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { SpeechEngine } from '@/domain/listening';
import { splitVerseWords } from '@/domain/quran';
import type { RecitalCue, RecitalMark, RecitalSummary } from '@/domain/memorize';
import { useGenderedTranslation } from '@/features/gender';
import { playFeedback, playHaptic } from '@/features/feedback';
import {
  ActionButton,
  AppText,
  ProgressRing,
  Screen,
  fontFamily,
  fractionText,
  inkLine,
  inkMetrics,
  layout,
  quranDisplayText,
  quranVerseMark,
  radius,
  spacing,
  useColors,
} from '@/ui';

import { MEMORIZE_SCREEN_CONFIG } from './config';
import { Cartouche, TopBar } from './parts';
import { RecitalWord } from './recital-word';
import { useRecital } from './use-recital';
import type { SurahTexts } from './use-surah-texts';

/** The end of a verse as Amiri Quran draws it: the ornament around the number (D53). */
const verseMark = quranVerseMark;

/** The haptic of a mistake (owner: impact light), and the end. Nothing else: a touch per word would tire. */
function feel(cue: RecitalCue): void {
  if (cue === 'mistake') playHaptic('light');
  if (cue === 'finished') playFeedback('celebrate');
}

/**
 * Step 5, by heart (shots 20 to 29): a blank page with the surah's cartouche; the words write
 * themselves where they belong as they are recited. A wrong word stays red and the recital goes
 * on; the red clears when the word is said again. At the end: the score, "27 mots sur 29", the
 * words to review in their verse. Nothing here changes the khatma or the garden (owner, D8).
 */
export function RecitalScreen({
  title,
  texts,
  createEngine,
  onScore,
  onReview,
  onLeave,
}: {
  title: string;
  texts: SurahTexts;
  createEngine: () => SpeechEngine | null;
  onScore: (score: number) => void;
  onReview: () => void;
  onLeave: () => void;
}) {
  const { t } = useGenderedTranslation('memorize');
  const colors = useColors();
  const verses = useMemo(
    () => texts.uthmani.verses.map((verse) => splitVerseWords(verse)),
    [texts],
  );
  const words = useMemo(() => verses.flat(), [verses]);
  const recital = useRecital({ words, createEngine, onCue: feel });
  const { state, status, summary } = recital;
  // The score is kept once per recital, when it ends.
  const reported = useRef(false);
  const score = summary?.score ?? null;
  useEffect(() => {
    if (score === null) {
      reported.current = false;
      return;
    }
    if (reported.current) return;
    reported.current = true;
    onScore(score);
  }, [score, onScore]);
  const starts = useMemo(
    () => verses.map((_, verse) => verses.slice(0, verse).flat().length),
    [verses],
  );

  const revealed = state.marks.filter((mark) => mark !== 'hidden' && mark !== 'red').length;
  const redIndex = state.marks.lastIndexOf('red');
  const size = MEMORIZE_SCREEN_CONFIG.recitalTextSize;
  const isStarted = status !== 'idle';
  const isListening = status === 'starting' || status === 'listening';

  return (
    <Screen background="paper" testID="memorize-recital">
      <TopBar
        title={title}
        subtitle={t('recite.pill')}
        kind="close"
        label={t('close')}
        onLeave={onLeave}
        trailing={
          isStarted ? (
            <View style={[styles.counter, { backgroundColor: colors.surface }]}>
              <AppText
                variant="headline"
                color="ink"
                accessibilityLabel={t('recite.counter', { n: revealed, total: words.length })}
              >
                {fractionText(revealed, words.length)}
              </AppText>
            </View>
          ) : null
        }
      />
      <ScrollView contentContainerStyle={styles.page}>
        <Cartouche surah={texts.uthmani.surah} />
        <View style={styles.words} testID="memorize-recital-page">
          {verses.map((verseWords, verse) => {
            const first = starts[verse] ?? 0;
            const lastMark = state.marks[first + verseWords.length - 1];
            const sealed = lastMark !== undefined && lastMark !== 'hidden' && lastMark !== 'red';
            return [
              ...verseWords.map((word, offset) => {
                const at = first + offset;
                return (
                  <RecitalWord
                    key={at}
                    word={word}
                    mark={state.marks[at] ?? 'hidden'}
                    hint={at === state.next ? state.hint : 0}
                    size={size}
                    testID={`memorize-word-${at}`}
                  />
                );
              }),
              <Text
                key={`mark-${verse}`}
                style={{
                  fontFamily: fontFamily.quran,
                  fontSize: size,
                  lineHeight: size * 2,
                  color: colors.ornament,
                  opacity: sealed ? 1 : 0,
                }}
              >
                {verseMark(verse + 1)}
              </Text>,
            ];
          })}
        </View>
        {isStarted ? null : (
          <View style={styles.invite}>
            <AppText variant="title2" color="inkSecondary" align="center">
              {t('recite.invite')}
            </AppText>
            <AppText variant="subhead" color="inkSecondary" align="center">
              {t('recite.inviteText')}
            </AppText>
          </View>
        )}
      </ScrollView>

      {status === 'idle' ? (
        <View style={styles.bottom}>
          <ActionButton
            label={t('recite.begin')}
            symbol={{ ios: 'mic.fill', android: 'mic' }}
            onPress={recital.start}
            testID="memorize-begin"
          />
        </View>
      ) : null}

      {isListening ? (
        <View
          style={[styles.bar, { backgroundColor: colors.followBarStart }]}
          testID="memorize-bar"
        >
          <View style={styles.barText}>
            <AppText variant="headline" color="onFollowBar">
              {t('recite.listening')}
            </AppText>
            {redIndex >= 0 ? (
              <View style={styles.sayAgain}>
                <AppText variant="subhead" color="onFollowBarSecondary">
                  {t('recite.sayAgain')}
                </AppText>
                <Text
                  style={[styles.barWord, { color: colors.onFollowBar }]}
                  testID="memorize-say-again"
                >
                  {quranDisplayText(words[redIndex] ?? '')}
                </Text>
              </View>
            ) : state.hint > 0 ? (
              <AppText variant="subhead" color="onFollowBarSecondary">
                {t('recite.takeTime')}
              </AppText>
            ) : (
              <Text
                numberOfLines={1}
                style={[styles.heard, { color: colors.onFollowBarSecondary }]}
              >
                {recital.heardWords.join(' ')}
              </Text>
            )}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('recite.stop')}
            onPress={recital.stop}
            testID="memorize-stop"
            style={[styles.stop, { backgroundColor: colors.followBarControl }]}
          >
            <View style={[styles.stopSquare, { backgroundColor: colors.onFollowBar }]} />
          </Pressable>
        </View>
      ) : null}

      {status === 'denied' || status === 'failed' || status === 'unavailable' ? (
        <View
          style={[styles.card, { backgroundColor: colors.surface }]}
          testID={`memorize-recital-${status}`}
        >
          <AppText variant="body" color="ink">
            {t(`recite.${status}`)}
          </AppText>
          {status === 'unavailable' ? null : (
            <ActionButton label={t('recite.retry')} onPress={recital.reset} />
          )}
          <ActionButton variant="tonal" label={t('round.toPath')} onPress={onLeave} />
        </View>
      ) : null}

      {summary !== null ? (
        <EndCard
          title={title}
          summary={summary}
          marks={state.marks}
          verses={verses}
          words={words}
          onReview={onReview}
          onAgain={recital.reset}
          onLeave={onLeave}
        />
      ) : null}
    </Screen>
  );
}

function EndCard({
  title,
  summary,
  marks,
  verses,
  words,
  onReview,
  onAgain,
  onLeave,
}: {
  title: string;
  summary: RecitalSummary;
  marks: readonly RecitalMark[];
  verses: readonly (readonly string[])[];
  words: readonly string[];
  onReview: () => void;
  onAgain: () => void;
  onLeave: () => void;
}) {
  const { t } = useGenderedTranslation('memorize');
  const colors = useColors();
  const percent = Math.round(summary.score * 100);
  const starts = verses.map((_, verse) => verses.slice(0, verse).flat().length);
  return (
    <View
      style={[styles.card, styles.end, { backgroundColor: colors.surface }]}
      testID="memorize-end"
    >
      <View style={styles.endHead}>
        <ProgressRing
          progress={summary.score}
          size="large"
          tone="growth"
          accessibilityLabel={t('end.percent', { percent })}
          accessibilityValue={`${percent} %`}
        >
          <AppText variant="headline" color="ink">{`${percent} %`}</AppText>
        </ProgressRing>
        <View style={styles.endTitle}>
          <AppText variant="title2" color="ink" accessibilityRole="header">
            {t('end.title', { name: title })}
          </AppText>
          <AppText variant="subhead" color="inkSecondary">
            {t('end.words', { n: summary.recited, total: summary.total })}
          </AppText>
        </View>
      </View>
      {summary.toReview.length === 0 ? (
        <AppText variant="subhead" color="inkSecondary">
          {t('end.nothing')}
        </AppText>
      ) : (
        <View style={styles.review}>
          <AppText variant="footnote" color="inkSecondary" accessibilityRole="header">
            {t('end.review')}
          </AppText>
          {summary.toReview.map((at) => {
            const verse = starts.findLastIndex((start) => start <= at);
            const mark = marks[at];
            const isHelped = mark === 'helped';
            const reason = isHelped
              ? t('end.helped')
              : mark === 'red'
                ? t('end.red')
                : t('end.corrected');
            return (
              <View key={at} style={styles.reviewRow} testID={`memorize-review-${at}`}>
                <View
                  style={[
                    styles.reviewWord,
                    {
                      backgroundColor: isHelped
                        ? colors.followCurrentBack
                        : colors.followRereadBack,
                    },
                  ]}
                >
                  <Text
                    allowFontScaling={false}
                    style={[
                      styles.reviewText,
                      { color: isHelped ? colors.ornament : colors.followRereadInk },
                    ]}
                  >
                    {quranDisplayText(words[at] ?? '')}
                  </Text>
                </View>
                <Text
                  numberOfLines={1}
                  style={[styles.reviewVerse, { color: colors.inkSecondary }]}
                >
                  {quranDisplayText((verses[verse] ?? []).join(' '))}
                </Text>
                <AppText variant="footnote" color="inkSecondary">
                  {reason}
                </AppText>
              </View>
            );
          })}
        </View>
      )}
      <View style={styles.endButtons}>
        {summary.toReview.length > 0 ? (
          <ActionButton
            label={t('end.reviewThese', { count: summary.toReview.length })}
            onPress={onReview}
            testID="memorize-review"
          />
        ) : null}
        <ActionButton
          variant="tonal"
          label={t('end.again')}
          onPress={onAgain}
          testID="memorize-again"
        />
        <ActionButton variant="plain" label={t('round.toPath')} onPress={onLeave} />
      </View>
    </View>
  );
}

const REVIEW_WORD_SIZE = 24;
const REVIEW_LINE = inkLine(inkMetrics.quran, REVIEW_WORD_SIZE);

const styles = StyleSheet.create({
  page: { paddingHorizontal: layout.screenMargin, paddingBottom: 220, gap: spacing.md },
  words: {
    direction: 'rtl',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: spacing.sm,
  },
  invite: { position: 'absolute', top: 260, start: spacing.xl, end: spacing.xl, gap: spacing.sm },
  counter: {
    minHeight: layout.touchTarget,
    borderRadius: layout.touchTarget / 2,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
  },
  bottom: {
    position: 'absolute',
    start: layout.screenMargin,
    end: layout.screenMargin,
    bottom: spacing.xl,
  },
  bar: {
    position: 'absolute',
    start: layout.screenMargin,
    end: layout.screenMargin,
    bottom: spacing.lg,
    minHeight: 76,
    borderRadius: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingStart: spacing.lg,
    paddingEnd: spacing.sm,
  },
  barText: { flex: 1, gap: 2 },
  sayAgain: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  barWord: { fontFamily: fontFamily.quran, fontSize: 20 },
  heard: { fontFamily: fontFamily.quran, fontSize: 17, writingDirection: 'rtl' },
  stop: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  stopSquare: { width: 16, height: 16, borderRadius: 4 },
  card: {
    position: 'absolute',
    start: spacing.sm,
    end: spacing.sm,
    bottom: spacing.lg,
    borderRadius: radius.glassPanel,
    padding: spacing.md,
    gap: spacing.sm,
  },
  end: { gap: spacing.md },
  endHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  endTitle: { flex: 1, gap: 2 },
  review: { gap: spacing.xs },
  reviewRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  reviewWord: {
    minWidth: 88,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  // In a tile of 52 points: the word's line holds every glyph of the font and is its own height
  // (`inkLine`: measured in the tile, the text was given 52 points on a phone and lost what hangs
  // under its letters), and the letters sit in the middle of the tile.
  reviewText: {
    fontFamily: fontFamily.quran,
    fontSize: REVIEW_WORD_SIZE,
    lineHeight: REVIEW_LINE.lineHeight,
    height: REVIEW_LINE.height,
    writingDirection: 'rtl',
    transform: [{ translateY: REVIEW_LINE.translateY }],
  },
  reviewVerse: {
    flex: 1,
    fontFamily: fontFamily.quran,
    fontSize: 17,
    writingDirection: 'rtl',
    textAlign: 'right',
  },
  endButtons: { gap: spacing.sm },
});
