import { useEffect, useMemo, useRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import type { SpeechEngine } from '@/domain/listening';
import { splitVerseWords } from '@/domain/quran';
import type { RecitalCue, RecitalMark, RecitalSummary } from '@/domain/memorize';
import { useGenderedTranslation } from '@/features/gender';
import { playFeedback, playHaptic } from '@/features/feedback';
import {
  ActionButton,
  AppText,
  ProgressThread,
  Screen,
  fontFamily,
  inkLine,
  inkMetrics,
  layout,
  quranDisplayText,
  quranVerseMark,
  radius,
  spacing,
  useColors,
  useReducedMotion,
} from '@/ui';

import { MEMORIZE_SCREEN_CONFIG } from './config';
import { CloseButton, InkedLine, ListeningBar } from './parts';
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
 * Step 5, by heart (ui-award `memorize-recital`, `memorize-end`, D96): a blank page under the
 * surah's name; the words write themselves where they belong as they are recited, the last one
 * said in green, and the thread of water at the top counts them, in words beside it. A wrong word
 * stays red and the recital goes on; the red clears when the word is said again. At the end the
 * page is turned: a blank page again, on which the bilan writes itself — the count, the surah by
 * heart, the words to review in their verse. Nothing here changes the khatma or the garden
 * (owner, D8), nor how the recital is heard and judged (`useRecital`).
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
  const latest = state.next - 1;
  const size = MEMORIZE_SCREEN_CONFIG.recitalTextSize;
  const isStarted = status !== 'idle';
  const isListening = status === 'starting' || status === 'listening';
  const counter = t('recite.counter', { n: revealed, total: words.length });

  if (summary !== null) {
    return (
      <EndPage
        title={title}
        summary={summary}
        marks={state.marks}
        verses={verses}
        words={words}
        onReview={onReview}
        onAgain={recital.reset}
        onLeave={onLeave}
      />
    );
  }

  return (
    <Screen background="canvas" testID="memorize-recital">
      <View style={styles.top}>
        <CloseButton label={t('close')} onPress={onLeave} />
        <View style={styles.thread}>
          {isStarted ? (
            <ProgressThread
              value={{ kind: 'counted', reached: revealed, total: words.length }}
              hasNotches={false}
              animatesChange
              accessibilityLabel={t('recite.thread')}
              accessibilityValue={counter}
              testID="memorize-recital-thread"
            />
          ) : null}
        </View>
        {isStarted ? (
          <AppText variant="footnote" emphasized color="inkSecondary">
            {counter}
          </AppText>
        ) : null}
      </View>
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.head}>
          <AppText variant="title2" color="ink" align="center">
            {title}
          </AppText>
          <AppText variant="footnote" color="inkSecondary" align="center">
            {t('recite.pill')}
          </AppText>
        </View>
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
                    isLatest={isListening && at === latest}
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
        <View style={styles.bottom}>
          <ListeningBar
            title={t('recite.listening')}
            detail={
              redIndex >= 0 ? (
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
              ) : state.hint > 0 || recital.heardWords.length === 0 ? (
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
              )
            }
            stopLabel={t('recite.stop')}
            onStop={recital.stop}
            stopTestID="memorize-stop"
            testID="memorize-bar"
          />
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
    </Screen>
  );
}

/**
 * The bilan (ui-award `memorize-end`): the page is turned and a blank one writes itself, line
 * after line — the words said by heart in a large figure of water, « Al-Ikhlas, de mémoire », one
 * true sentence, then what is to review, named in its verse, not graded. One filled button
 * (buttons.md › Best practices): to review when there is something to review, else back to the
 * path. The buttons are there from the first frame: the writing never holds them.
 */
function EndPage({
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
  const reducedMotion = useReducedMotion();
  const percent = Math.round(summary.score * 100);
  const starts = verses.map((_, verse) => verses.slice(0, verse).flat().length);
  const hasReview = summary.toReview.length > 0;
  return (
    <Screen background="canvas" testID="memorize-end">
      <View style={styles.top}>
        <CloseButton label={t('close')} onPress={onLeave} />
      </View>
      <ScrollView contentContainerStyle={styles.endPage}>
        <InkedLine order={0} reducedMotion={reducedMotion}>
          <View
            accessible
            accessibilityLabel={t('end.words', { n: summary.recited, total: summary.total })}
            style={styles.figure}
            testID="memorize-end-figure"
          >
            <AppText variant="hero" color="water">
              {String(summary.recited)}
            </AppText>
            <AppText variant="title2" color="inkSecondary">
              {` / ${summary.total}`}
            </AppText>
          </View>
        </InkedLine>
        <InkedLine order={1} reducedMotion={reducedMotion}>
          <AppText variant="title1" color="ink" align="center">
            {t('end.title', { name: title })}
          </AppText>
        </InkedLine>
        <InkedLine order={2} reducedMotion={reducedMotion}>
          <AppText variant="body" color="inkSecondary" align="center">
            {hasReview ? t('end.percent', { percent }) : t('end.nothing')}
          </AppText>
        </InkedLine>
        {hasReview ? (
          <View style={styles.review}>
            <InkedLine order={3} reducedMotion={reducedMotion}>
              <AppText
                variant="footnote"
                emphasized
                color="inkSecondary"
                accessibilityRole="header"
              >
                {t('end.review')}
              </AppText>
            </InkedLine>
            {summary.toReview.map((at, index) => {
              const verse = starts.findLastIndex((start) => start <= at);
              const mark = marks[at];
              const isHelped = mark === 'helped';
              const reason = isHelped
                ? t('end.helped')
                : mark === 'red'
                  ? t('end.red')
                  : t('end.corrected');
              return (
                <InkedLine key={at} order={4 + index} reducedMotion={reducedMotion}>
                  <View style={styles.reviewRow} testID={`memorize-review-${at}`}>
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
                </InkedLine>
              );
            })}
          </View>
        ) : null}
      </ScrollView>
      <View style={styles.endButtons}>
        {hasReview ? (
          <ActionButton
            label={t('end.reviewThese', { count: summary.toReview.length })}
            onPress={onReview}
            testID="memorize-review"
          />
        ) : (
          <ActionButton label={t('round.toPath')} onPress={onLeave} testID="memorize-to-path" />
        )}
        <ActionButton
          variant="plain"
          label={t('end.again')}
          onPress={onAgain}
          testID="memorize-again"
        />
        {hasReview ? (
          <ActionButton variant="plain" label={t('round.toPath')} onPress={onLeave} />
        ) : null}
      </View>
    </Screen>
  );
}

const REVIEW_WORD_SIZE = 24;
const REVIEW_LINE = inkLine(inkMetrics.quran, REVIEW_WORD_SIZE);

const styles = StyleSheet.create({
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
    paddingStart: spacing.s3,
    paddingEnd: layout.screenMargin,
    paddingVertical: spacing.sm,
    minHeight: layout.touchTarget + spacing.md,
  },
  thread: { flex: 1 },
  page: { paddingHorizontal: layout.screenMargin, paddingBottom: 220, gap: spacing.lg },
  head: { paddingTop: spacing.lg, gap: spacing.xs },
  words: {
    direction: 'rtl',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: spacing.sm,
  },
  // Over the blank page, where the first verses will be written (the words are laid out, unseen).
  invite: {
    position: 'absolute',
    top: MEMORIZE_SCREEN_CONFIG.inviteTop,
    start: spacing.xl,
    end: spacing.xl,
    gap: spacing.sm,
  },
  bottom: {
    position: 'absolute',
    start: layout.screenMargin,
    end: layout.screenMargin,
    bottom: spacing.xl,
  },
  sayAgain: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  barWord: { fontFamily: fontFamily.quran, fontSize: 20 },
  heard: { fontFamily: fontFamily.quran, fontSize: 17, writingDirection: 'rtl' },
  card: {
    position: 'absolute',
    start: spacing.sm,
    end: spacing.sm,
    bottom: spacing.lg,
    borderRadius: radius.l,
    padding: spacing.md,
    gap: spacing.sm,
  },
  endPage: {
    flexGrow: 1,
    paddingHorizontal: layout.screenMargin,
    paddingTop: spacing.xl + spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.sm,
  },
  // At the largest text sizes « 337 / 337 » is wider than the page: « / 337 » goes under the
  // figure rather than past the edge (typography.md › wrap to multiple lines rather than truncate).
  figure: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'center',
  },
  review: { gap: spacing.xs, paddingTop: spacing.lg },
  reviewRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  reviewWord: {
    minWidth: 88,
    height: 52,
    borderRadius: radius.s,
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
  endButtons: {
    gap: spacing.sm,
    paddingHorizontal: layout.screenMargin,
    paddingBottom: spacing.lg,
  },
});
