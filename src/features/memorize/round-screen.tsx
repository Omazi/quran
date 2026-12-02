import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, type ColorValue } from 'react-native';

import {
  MEMORIZE_CONFIG,
  judgeSpokenContinuation,
  spokenContinuationReached,
  type MemorizeStep,
  type SpokenVerdict,
} from '@/domain/memorize';
import { isQuranWord } from '@/data/quran';
import { useGenderedTranslation } from '@/features/gender';
import { playHaptic } from '@/features/feedback';
import {
  ActionButton,
  AppText,
  Icon,
  ProgressThread,
  Screen,
  fontFamily,
  layout,
  quranDisplayText,
  quranVerseMark,
  radius,
  spacing,
  useColors,
  useElevation,
  useReducedMotion,
  type IconSymbol,
} from '@/ui';

import { MEMORIZE_SCREEN_CONFIG } from './config';
import { MistWord } from './mist-word';
import { ChoiceButton, CloseButton, InkedLine, ListeningBar } from './parts';
import { buildRound, roundScore, type RoundExercise } from './rounds';
import { STEP_COPY } from './steps';
import { useSpokenAnswer, type SpokenOutcome } from './use-spoken-answer';
import type { SurahTexts } from './use-surah-texts';
import type { SpeechEngine } from '@/domain/listening';

type ChoiceState = 'idle' | 'wrong' | 'spent' | 'right';

/** Why nothing could be heard, said calmly above the choices. */
const NOT_HEARD_NOTE: Record<Exclude<SpokenOutcome, 'heard'>, string> = {
  unavailable: 'continue.noVoice',
  denied: 'continue.denied',
  failed: 'continue.failed',
};

/** The end of a verse as Amiri Quran draws it: the ornament around the number (D53). */
const verseMark = quranVerseMark;

const CHECK: IconSymbol = { ios: 'checkmark', android: 'check' };

function choiceTexts(exercise: RoundExercise, texts: SurahTexts): string[] {
  if (exercise.kind === 'gap') return [...exercise.choices];
  if (exercise.kind === 'continuation') return exercise.choices.map((choice) => choice.join(' '));
  return exercise.choices.map((verse) => texts.uthmani.verses[verse - 1] ?? '');
}

/**
 * Steps 2 to 4 (shots 04 to 13): one exercise per verse, a choice among four (or the
 * continuation said aloud), the right answer written into its place, then the next verse. At the
 * end, the score: the next step opens from 80 %.
 */
export function RoundScreen({
  step,
  title,
  texts,
  seed,
  createVoiceEngine,
  onScore,
  onLeave,
}: {
  step: Extract<MemorizeStep, 'gaps' | 'continue' | 'which-verse'>;
  title: string;
  texts: SurahTexts;
  seed: number;
  /** An engine for the continuation said aloud, given the words expected (for the simulation). */
  createVoiceEngine: (expectedHeard: readonly string[]) => SpeechEngine | null;
  onScore: (score: number) => void;
  onLeave: () => void;
}) {
  const { t } = useGenderedTranslation('memorize');
  const colors = useColors();
  const floating = useElevation('floating');
  const reducedMotion = useReducedMotion();
  const [attempt, setAttempt] = useState(0);
  const round = useMemo(
    () => buildRound(step, texts.uthmani, seed + attempt, texts.elsewhere),
    [step, texts, seed, attempt],
  );
  const [at, setAt] = useState(0);
  const [states, setStates] = useState<Record<number, ChoiceState>>({});
  const [firstRight, setFirstRight] = useState<boolean[]>([]);
  const [solved, setSolved] = useState(false);
  const [showChoices, setShowChoices] = useState(step !== 'continue');
  const [note, setNote] = useState<string | null>(null);
  const exercise = round[at];
  const expectedHeard = useMemo(() => {
    if (exercise?.kind !== 'continuation') return [];
    const words = texts.heardVerses[exercise.verse - 1] ?? [];
    return words.slice(exercise.shown.length, exercise.shown.length + exercise.rest.length);
  }, [exercise, texts]);
  const isDone = at >= round.length;
  const score = roundScore(firstRight);

  // The continuation said aloud: a verdict only on evidence (judgeSpokenContinuation).
  const voice = useSpokenAnswer(
    () => createVoiceEngine(expectedHeard),
    (status, heard, closed) => {
      if (exercise?.kind !== 'continuation') return;
      if (status !== 'heard') {
        setNote(t(NOT_HEARD_NOTE[status]));
        setShowChoices(true);
        return;
      }
      const verdict: SpokenVerdict = judgeSpokenContinuation(exercise, heard, { isQuranWord });
      // « Juste » at once; its haptic once the microphone is closed, or it would be muted (D78).
      if (verdict === 'right') solve(true, closed);
      else {
        setNote(verdict === 'wrong' ? t('round.wrong') : t('continue.unsure'));
        setShowChoices(true);
      }
    },
    // Right as soon as the words make it right (D78): right stays right as words are added.
    (heard) =>
      exercise?.kind === 'continuation' && judgeSpokenContinuation(exercise, heard) === 'right',
  );

  function next() {
    setStates({});
    setSolved(false);
    setNote(null);
    setShowChoices(step !== 'continue');
    voice.reset();
    setAt((index) => index + 1);
  }

  /** `feltAfter`: the success haptic waits for it (a spoken answer: the microphone closing). */
  function solve(wasFirst: boolean, feltAfter?: Promise<void>) {
    if (feltAfter === undefined) playHaptic('success');
    else void feltAfter.then(() => playHaptic('success'));
    setSolved(true);
    setFirstRight((list) => [...list, wasFirst]);
    const isLast = at + 1 >= round.length;
    setTimeout(() => {
      if (isLast) onScore(roundScore([...firstRight, wasFirst]));
      next();
    }, MEMORIZE_SCREEN_CONFIG.nextExerciseDelayMs);
  }

  const choose = (index: number) => {
    if (exercise === undefined || solved) return;
    if (index === exercise.answer) {
      const missed = Object.values(states).some((state) => state === 'spent');
      setStates((current) => ({ ...current, [index]: 'right' }));
      solve(!missed && note === null);
      return;
    }
    playHaptic('light');
    setStates((current) => ({ ...current, [index]: 'wrong' }));
    setTimeout(() => setStates((current) => ({ ...current, [index]: 'spent' })), 360);
  };

  const top = (reached: number, counter: string | null) => (
    <View style={styles.top}>
      <CloseButton label={t('close')} onPress={onLeave} />
      <View style={styles.thread}>
        <ProgressThread
          value={{ kind: 'counted', reached, total: round.length }}
          animatesChange
          isGoldWhenComplete={false}
          accessibilityLabel={t('round.thread')}
          accessibilityValue={t('round.of', {
            n: Math.min(at + 1, round.length),
            total: round.length,
          })}
          testID="memorize-round-thread"
        />
      </View>
      {counter === null ? null : (
        <AppText variant="footnote" emphasized color="inkSecondary">
          {counter}
        </AppText>
      )}
    </View>
  );

  if (isDone) {
    const passed = score >= MEMORIZE_CONFIG.passScore;
    const right = firstRight.filter(Boolean).length;
    return (
      <Screen background="canvas" testID="memorize-round-done">
        {top(round.length, null)}
        <View style={styles.summary}>
          <InkedLine order={0} reducedMotion={reducedMotion}>
            <AppText variant="largeTitle" color="ink" align="center">
              {t('round.score', { right, total: round.length })}
            </AppText>
          </InkedLine>
          <InkedLine order={1} reducedMotion={reducedMotion}>
            <AppText variant="title2" color="ink" align="center">
              {t(STEP_COPY[step].name)}
            </AppText>
          </InkedLine>
          <InkedLine order={2} reducedMotion={reducedMotion}>
            <AppText variant="body" color="inkSecondary" align="center">
              {passed ? t('round.passed') : t('round.notYet')}
            </AppText>
          </InkedLine>
        </View>
        <View style={styles.footer}>
          <ActionButton label={t('round.toPath')} onPress={onLeave} testID="memorize-round-path" />
          <ActionButton
            variant="plain"
            label={t('round.again')}
            onPress={() => {
              setAttempt((value) => value + 1);
              setAt(0);
              setFirstRight([]);
              setStates({});
              setSolved(false);
              setNote(null);
            }}
            testID="memorize-round-again"
          />
        </View>
      </Screen>
    );
  }
  if (exercise === undefined) return null;
  const quran = (size: number, color: ColorValue = colors.ink) => ({
    fontFamily: fontFamily.quran,
    fontSize: size,
    lineHeight: size * 2,
    color,
  });
  const size = MEMORIZE_SCREEN_CONFIG.exerciseTextSize;
  const prompt =
    exercise.kind === 'gap'
      ? t('gaps.prompt')
      : exercise.kind === 'continuation'
        ? t('continue.prompt')
        : exercise.after === null
          ? t('which.first')
          : t('which.prompt');
  const choices = choiceTexts(exercise, texts);
  // How far the voice has come in the rest, for the display only: the verdict is not changed.
  const saidCount =
    exercise.kind === 'continuation' ? spokenContinuationReached(exercise, voice.heard) : 0;
  const reference = (verse: number) => (
    <AppText variant="footnote" emphasized color="inkSecondary" align="center">
      {t('round.verseRef', { name: title, verse })}
    </AppText>
  );
  // The verse card (ui-award `.vcard`): warm white, lifted, a faint gold rim drawn apart so that
  // only the rim is faint.
  const cardFrame = (children: React.ReactNode) => (
    <View style={[styles.card, { backgroundColor: colors.surface, boxShadow: floating }]}>
      <View pointerEvents="none" style={[styles.rim, { borderColor: colors.ornamentLine }]} />
      {children}
    </View>
  );
  const card = (children: React.ReactNode, verse: number) =>
    cardFrame(
      <>
        {children}
        {reference(verse)}
      </>,
    );
  const waitingMark = (verse: number) => (
    <Text
      style={[
        quran(size, colors.ornament),
        { opacity: solved ? 1 : MEMORIZE_SCREEN_CONFIG.waitingMarkOpacity },
      ]}
    >
      {verseMark(verse)}
    </Text>
  );

  return (
    <Screen background="canvas" testID={`memorize-round-${step}`}>
      {top(at + (solved ? 1 : 0), t('round.of', { n: at + 1, total: round.length }))}
      <ScrollView contentContainerStyle={styles.body}>
        <AppText variant="title2" color="ink" align="center" accessibilityRole="header">
          {prompt}
        </AppText>
        <View style={styles.middle}>
          {exercise.kind === 'gap'
            ? card(
                <View style={styles.verse} testID="memorize-gap-verse">
                  {exercise.words.map((word, index) =>
                    index === exercise.gapIndex ? (
                      solved ? (
                        <InkedLine key={index} order={0} reducedMotion={reducedMotion}>
                          <Text
                            style={[
                              quran(size),
                              styles.filled,
                              { borderColor: colors.ornamentLine },
                            ]}
                          >
                            {quranDisplayText(word)}
                          </Text>
                        </InkedLine>
                      ) : (
                        <View
                          key={index}
                          accessibilityLabel="…"
                          style={[
                            styles.slot,
                            {
                              borderColor: colors.ornamentLine,
                              backgroundColor: colors.surfaceInset,
                            },
                          ]}
                        />
                      )
                    ) : (
                      <Text key={index} style={quran(size)}>
                        {quranDisplayText(word)}
                      </Text>
                    ),
                  )}
                  {waitingMark(exercise.verse)}
                </View>,
                exercise.verse,
              )
            : null}
          {exercise.kind === 'continuation'
            ? card(
                <View
                  style={styles.verse}
                  testID="memorize-continuation-verse"
                  accessibilityHint={solved ? undefined : t('round.mist')}
                >
                  {exercise.shown.map((word, index) => (
                    <Text key={`shown-${index}`} style={quran(size)}>
                      {quranDisplayText(word)}
                    </Text>
                  ))}
                  {exercise.rest.map((word, index) => (
                    <MistWord
                      key={`${at}-${attempt}-${index}`}
                      word={word}
                      size={size}
                      isRevealed={solved || index < saidCount}
                      tone={index < saidCount ? 'said' : 'ink'}
                      delayMs={
                        solved && index >= saidCount
                          ? (index - saidCount) * MEMORIZE_SCREEN_CONFIG.mistStaggerMs
                          : 0
                      }
                      reducedMotion={reducedMotion}
                      testID={`memorize-rest-${index}`}
                    />
                  ))}
                  {waitingMark(exercise.verse)}
                </View>,
                exercise.verse,
              )
            : null}
          {exercise.kind === 'which-verse' && (exercise.after !== null || solved)
            ? cardFrame(
                <>
                  {exercise.after === null ? null : (
                    <Text style={[quran(24), styles.centred]}>
                      {`${quranDisplayText(texts.uthmani.verses[exercise.after - 1] ?? '')} ${verseMark(exercise.after)}`}
                    </Text>
                  )}
                  {solved ? (
                    <InkedLine order={0} reducedMotion={reducedMotion}>
                      <Text style={[quran(24), styles.centred]}>
                        {`${quranDisplayText(texts.uthmani.verses[exercise.verse - 1] ?? '')} ${verseMark(exercise.verse)}`}
                      </Text>
                    </InkedLine>
                  ) : null}
                  {reference(solved || exercise.after === null ? exercise.verse : exercise.after)}
                </>,
              )
            : null}
          {solved ? (
            <View style={styles.verdict} accessible accessibilityLiveRegion="polite">
              <Icon symbol={CHECK} textStyle="title3" color="actionTint" />
              <AppText variant="title3" color="actionTint">
                {t('round.right')}
              </AppText>
            </View>
          ) : null}
          {!solved && note !== null ? (
            <AppText variant="subhead" color="inkSecondary" align="center">
              {note}
            </AppText>
          ) : null}
          {!solved && showChoices ? (
            <View style={exercise.kind === 'gap' ? styles.grid : styles.list}>
              {choices.map((text, index) => (
                <View key={index} style={exercise.kind === 'gap' ? styles.gridCell : undefined}>
                  <ChoiceButton
                    text={text}
                    size={exercise.kind === 'gap' ? 26 : 21}
                    state={states[index] ?? 'idle'}
                    onPress={() => choose(index)}
                    testID={`memorize-choice-${index}`}
                  />
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>
      {!solved && !showChoices ? (
        <View style={styles.footer}>
          {voice.status === 'listening' ? (
            <ListeningBar
              title={t('recite.listening')}
              detail={
                <AppText variant="subhead" color="onFollowBarSecondary">
                  {t('recite.takeTime')}
                </AppText>
              }
              stopLabel={t('continue.finish')}
              stopHint={t('continue.finishHint')}
              onStop={voice.finish}
              stopTestID="memorize-speak-finish"
              testID="memorize-listening"
            />
          ) : (
            <ActionButton
              label={voice.status === 'starting' ? t('continue.starting') : t('continue.speak')}
              symbol={{ ios: 'mic.fill', android: 'mic' }}
              isLoading={voice.status === 'starting'}
              onPress={voice.listen}
              testID="memorize-speak"
            />
          )}
          <ActionButton
            variant="plain"
            label={t('continue.choose')}
            onPress={() => {
              voice.reset();
              setShowChoices(true);
            }}
            testID="memorize-choose"
          />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
    paddingStart: spacing.s3,
    paddingEnd: layout.screenMargin,
    paddingVertical: spacing.sm,
  },
  thread: { flex: 1 },
  summary: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: layout.screenMargin,
  },
  body: {
    flexGrow: 1,
    gap: spacing.lg,
    paddingHorizontal: layout.screenMargin,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
  },
  // The verse in the middle of the screen (ui-award `.vcard`), whatever is under it.
  middle: { flexGrow: 1, justifyContent: 'center', gap: spacing.md },
  card: {
    borderRadius: radius.l,
    paddingHorizontal: spacing.s5,
    paddingTop: spacing.lg,
    paddingBottom: spacing.s5,
    gap: spacing.sm,
  },
  rim: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
    borderRadius: radius.l,
    borderWidth: StyleSheet.hairlineWidth,
    opacity: MEMORIZE_SCREEN_CONFIG.cardRimOpacity,
  },
  verse: {
    direction: 'rtl',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    columnGap: spacing.sm,
  },
  slot: {
    width: 84,
    height: 40,
    borderRadius: radius.s,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  filled: { borderBottomWidth: 2 },
  centred: { textAlign: 'center', writingDirection: 'rtl' },
  verdict: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  footer: {
    gap: spacing.sm,
    paddingHorizontal: layout.screenMargin,
    paddingBottom: spacing.lg,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  gridCell: { width: '48%' },
  list: { gap: spacing.sm },
});
