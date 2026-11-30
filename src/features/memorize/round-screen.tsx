import { useMemo, useState } from 'react';
import { StyleSheet, Text, View, type ColorValue } from 'react-native';

import {
  MEMORIZE_CONFIG,
  judgeSpokenContinuation,
  type MemorizeStep,
  type SpokenVerdict,
} from '@/domain/memorize';
import { isQuranWord } from '@/data/quran';
import { useGenderedTranslation } from '@/features/gender';
import { playHaptic } from '@/features/feedback';
import {
  ActionButton,
  AppText,
  Screen,
  fontFamily,
  layout,
  quranDisplayText,
  quranVerseMark,
  spacing,
  useColors,
} from '@/ui';

import { MEMORIZE_SCREEN_CONFIG } from './config';
import { ChoiceButton, RoundDots, TopBar } from './parts';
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

  if (isDone) {
    const passed = score >= MEMORIZE_CONFIG.passScore;
    const right = firstRight.filter(Boolean).length;
    return (
      <Screen background="paper" testID="memorize-round-done">
        <TopBar
          title={t(STEP_COPY[step].name)}
          subtitle={title}
          kind="close"
          label={t('close')}
          onLeave={onLeave}
        />
        <View style={styles.summary}>
          <AppText variant="largeTitle" color="ink" align="center">
            {t('round.score', { right, total: round.length })}
          </AppText>
          <AppText variant="body" color="inkSecondary" align="center">
            {passed ? t('round.passed') : t('round.notYet')}
          </AppText>
          <ActionButton label={t('round.toPath')} onPress={onLeave} testID="memorize-round-path" />
          <ActionButton
            variant="tonal"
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

  return (
    <Screen background="paper" testID={`memorize-round-${step}`}>
      <TopBar
        title={t(STEP_COPY[step].name)}
        subtitle={t('round.of', { n: at + 1, total: round.length })}
        kind="close"
        label={t('close')}
        onLeave={onLeave}
      />
      <View style={styles.body}>
        <AppText variant="title2" color="ink" accessibilityRole="header">
          {prompt}
        </AppText>
        <RoundDots done={at} total={round.length} />
        <View style={styles.middle}>
          {exercise.kind === 'gap' ? (
            <View style={styles.verse} testID="memorize-gap-verse">
              {exercise.words.map((word, index) =>
                index === exercise.gapIndex ? (
                  solved ? (
                    <Text
                      key={index}
                      style={[quran(size), styles.filled, { borderColor: colors.ornamentLine }]}
                    >
                      {quranDisplayText(word)}
                    </Text>
                  ) : (
                    <View
                      key={index}
                      accessibilityLabel="…"
                      style={[
                        styles.slot,
                        { borderColor: colors.ornamentLine, backgroundColor: colors.surfaceInset },
                      ]}
                    />
                  )
                ) : (
                  <Text key={index} style={quran(size)}>
                    {quranDisplayText(word)}
                  </Text>
                ),
              )}
              <Text style={quran(size, colors.ornament)}>{verseMark(exercise.verse)}</Text>
            </View>
          ) : null}
          {exercise.kind === 'continuation' ? (
            <View style={styles.verse} testID="memorize-continuation-verse">
              {[...exercise.shown, ...(solved ? exercise.rest : [])].map((word, index) => (
                <Text key={index} style={quran(size)}>
                  {quranDisplayText(word)}
                </Text>
              ))}
              {solved ? null : <View style={[styles.tail, { borderColor: colors.ornamentLine }]} />}
            </View>
          ) : null}
          {exercise.kind === 'which-verse' ? (
            <View style={styles.which}>
              {exercise.after === null ? null : (
                <Text style={[quran(24), styles.centred]}>
                  {`${quranDisplayText(texts.uthmani.verses[exercise.after - 1] ?? '')} ${verseMark(exercise.after)}`}
                </Text>
              )}
              {solved ? (
                <Text style={[quran(24), styles.centred]}>
                  {`${quranDisplayText(texts.uthmani.verses[exercise.verse - 1] ?? '')} ${verseMark(exercise.verse)}`}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
        {solved ? (
          <AppText
            variant="headline"
            color="actionTint"
            align="center"
            accessibilityLiveRegion="polite"
          >
            {t('round.right')}
          </AppText>
        ) : null}
        {!solved && note !== null ? (
          <AppText variant="subhead" color="inkSecondary" align="center">
            {note}
          </AppText>
        ) : null}
        {!solved && !showChoices ? (
          <View style={styles.speak}>
            {voice.status === 'listening' ? (
              <AppText
                variant="headline"
                color="actionTint"
                align="center"
                accessibilityLiveRegion="polite"
                testID="memorize-listening"
              >
                {t('continue.listening')}
              </AppText>
            ) : null}
            {voice.status === 'listening' ? (
              <ActionButton
                variant="tonal"
                label={t('continue.finish')}
                symbol={{ ios: 'stop.fill', android: 'stop' }}
                accessibilityHint={t('continue.finishHint')}
                onPress={voice.finish}
                testID="memorize-speak-finish"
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: layout.screenMargin,
  },
  body: {
    flex: 1,
    gap: spacing.md,
    paddingHorizontal: layout.screenMargin,
    paddingBottom: spacing.xl,
  },
  middle: { justifyContent: 'center', minHeight: 160 },
  verse: {
    direction: 'rtl',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    columnGap: spacing.sm,
  },
  slot: { width: 84, height: 40, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed' },
  filled: { borderBottomWidth: 2 },
  tail: { width: 110, height: 2, borderTopWidth: 2, borderStyle: 'dotted', marginTop: spacing.md },
  which: { gap: spacing.sm },
  centred: { textAlign: 'center', writingDirection: 'rtl' },
  speak: { gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  gridCell: { width: '48%' },
  list: { gap: spacing.sm },
});
