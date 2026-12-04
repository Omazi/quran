import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';

import {
  REPEAT_CHOICES,
  SAY_BACK_DEFAULT,
  createRepeatPlan,
  estimateRepeatDurationMs,
  summarizeRepeatPlan,
  verseLengthMs,
  type Passes,
} from '@/domain/audio';
import type { VerseRef } from '@/domain/quran';
import { quranStructure } from '@/data/quran';
import { useGenderedTranslation } from '@/features/gender';
import {
  ActionButton,
  AppText,
  Icon,
  SegmentedChoice,
  layout,
  ltrFigure,
  radius,
  spacing,
  stateOpacity,
  useColors,
  useSafeInsets,
  type IconSymbol,
} from '@/ui';

import { SYMBOLS } from './parts';
import type { RecitationController, RecitationSnapshot } from './recitation-controller';
import { SheetHeader } from './sheet-header';

const MS_PER_MINUTE = 60_000;
const MINUS: IconSymbol = { ios: 'minus', android: 'remove' };
const PLUS: IconSymbol = { ios: 'plus', android: 'add' };
const TO: IconSymbol = { ios: 'chevron.forward', android: 'chevron_right' };

/** The passage first offered: the verse heard and the one after it (the mockup's 80 to 81). */
function firstPassage(
  snapshot: RecitationSnapshot,
  from: VerseRef | null,
): VerseRef & { to: number } {
  const { repeat, session } = snapshot;
  if (repeat !== null) return { surah: repeat.surah, verse: repeat.fromVerse, to: repeat.toVerse };
  const heard =
    session.phase === 'idle' || session.phase === 'ended'
      ? from
      : session.item.kind === 'verse'
        ? session.item.verse
        : { surah: session.item.surah, verse: 1 };
  const start = heard ?? { surah: 1, verse: 1 };
  const count = quranStructure.surah(start.surah).verseCount;
  return { ...start, to: Math.min(count, start.verse + 1) };
}

/**
 * « Répéter pour mémoriser » (maquette `repeat`, D103, rule 6), in the place of the player in the
 * same sheet (one sheet at a time, sheets.md › Best practices). Three questions in the order they
 * are asked: which passage, how many times each verse, how many times the whole; then the silence
 * to say it back, a switch in its row (toggles.md › Mobile), on by default; then one sentence that
 * says exactly what will be heard, the mockup's words (writing.md › Be clear). At each turn of the
 * passage each verse is heard the number of times chosen, in a row (D102, hypothesis 1).
 */
export function RepeatView({
  snapshot,
  controller,
  from,
  canGoBack,
  onBack,
  onClose,
}: {
  snapshot: RecitationSnapshot;
  controller: RecitationController;
  from: VerseRef | null;
  canGoBack: boolean;
  onBack: () => void;
  onClose: () => void;
}) {
  const { t } = useGenderedTranslation('recitations');
  const colors = useColors();
  const insets = useSafeInsets();
  const first = firstPassage(snapshot, from);
  const surah = first.surah;
  const verseCount = quranStructure.surah(surah).verseCount;
  const [fromVerse, setFromVerse] = useState(first.verse);
  const [toVerse, setToVerse] = useState(first.to);
  const [timesPerVerse, setTimes] = useState<number>(snapshot.repeat?.timesPerVerse ?? 3);
  const [passes, setPasses] = useState<Passes>(snapshot.repeat?.passes ?? 2);
  const [sayBack, setSayBack] = useState(snapshot.repeat?.sayBack ?? SAY_BACK_DEFAULT);
  const reciterId = snapshot.preferences.reciterId;
  const plan = createRepeatPlan(
    {
      from: { surah, verse: fromVerse },
      to: { surah, verse: toVerse },
      timesPerVerse,
      passes,
      sayBack,
    },
    (n) => quranStructure.surah(n).verseCount,
  );
  const summary = summarizeRepeatPlan(plan);
  const timings = snapshot.timings?.surah === surah ? snapshot.timings : null;
  const durationMs = estimateRepeatDurationMs(plan, (verse) =>
    timings === null ? null : verseLengthMs(timings.verses[verse.verse - 1] ?? []),
  );
  const times =
    summary.verseCount === 1
      ? t('repeat.timesOne', { count: timesPerVerse })
      : t('repeat.timesEach', { count: timesPerVerse });
  const verses = t('repeat.verses', { count: summary.verseCount });
  const sentence =
    passes === 'endless'
      ? t('repeat.summaryEndless', { verses, times })
      : passes === 1
        ? t('repeat.summaryOnce', { verses, times })
        : t('repeat.summary', { verses, times, passes: t('repeat.passes', { count: passes }) });
  const minutes = durationMs === null ? null : Math.round(durationMs / MS_PER_MINUTE);
  const duration =
    minutes === null
      ? null
      : minutes < 1
        ? t('repeat.underMinute')
        : t('repeat.minutes', { count: minutes });
  const start = () => {
    controller.playRepeat(plan);
    onClose();
  };
  return (
    <View style={styles.root} testID="repeat">
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.s5 }]}
      >
        <SheetHeader
          title={t('repeat.title')}
          canGoBack={canGoBack}
          onBack={onBack}
          onClose={onClose}
        />
        <View style={styles.range}>
          <VerseStepper
            label={t('repeat.from')}
            value={fromVerse}
            min={1}
            max={toVerse}
            onChange={setFromVerse}
            testID="repeat-from"
          />
          <View style={styles.to}>
            <Icon symbol={TO} textStyle="footnote" color="inkFaint" />
          </View>
          <VerseStepper
            label={t('repeat.to')}
            value={toVerse}
            min={fromVerse}
            max={verseCount}
            onChange={setToVerse}
            testID="repeat-to"
          />
        </View>
        <View style={styles.question}>
          <AppText variant="subhead" emphasized>
            {t('repeat.eachVerse')}
          </AppText>
          <SegmentedChoice
            label={t('repeat.eachVerse')}
            options={REPEAT_CHOICES.timesPerVerse.map((count) => ({
              value: String(count),
              label: t('repeat.timesValue', { count }),
            }))}
            value={String(timesPerVerse)}
            onChange={(value) => setTimes(Number(value))}
            testID="repeat-times"
          />
        </View>
        <View style={styles.question}>
          <AppText variant="subhead" emphasized>
            {t('repeat.wholePassage')}
          </AppText>
          <SegmentedChoice
            label={t('repeat.wholePassage')}
            options={REPEAT_CHOICES.passes.map((count) => ({
              value: String(count),
              label: count === 'endless' ? t('repeat.endless') : t('repeat.timesValue', { count }),
            }))}
            value={String(passes)}
            onChange={(value) => setPasses(value === 'endless' ? 'endless' : Number(value))}
            testID="repeat-passes"
          />
        </View>
        <View style={[styles.sayBack, { borderTopColor: colors.hairlineStrong }]}>
          <View style={styles.sayBackWords}>
            <AppText variant="body" emphasized>
              {t('repeat.sayBack')}
            </AppText>
            <AppText variant="footnote" color="inkSecondary">
              {t('repeat.sayBackDetail')}
            </AppText>
          </View>
          <Switch
            value={sayBack}
            onValueChange={setSayBack}
            accessibilityLabel={t('repeat.sayBack')}
            accessibilityHint={t('repeat.sayBackDetail')}
            testID="repeat-say-back"
          />
        </View>
        <View style={styles.foot}>
          <AppText variant="title3" accessibilityLiveRegion="polite" testID="repeat-summary">
            {duration === null ? sentence : `${sentence} ${duration}`}
          </AppText>
          <ActionButton
            label={t('repeat.start')}
            symbol={SYMBOLS.repeat}
            onPress={start}
            disabled={reciterId === null}
            testID="repeat-start"
          />
        </View>
      </ScrollView>
    </View>
  );
}

/**
 * A verse number between « − » and « + » (`.rep-range .stp`): one adjustable element for
 * VoiceOver, which reads the value and moves it by a swipe (voiceover.md; steppers.md › Best
 * practices: the value it changes is shown). The two halves are 44 points each.
 */
function VerseStepper({
  label,
  value,
  min,
  max,
  onChange,
  testID,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  testID: string;
}) {
  const { t } = useGenderedTranslation('recitations');
  const colors = useColors();
  const step = (by: number) => {
    const next = Math.min(max, Math.max(min, value + by));
    if (next !== value) onChange(next);
  };
  return (
    <View style={styles.stepper}>
      <AppText variant="footnote" emphasized color="inkSecondary">
        {label}
      </AppText>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min, max, now: value, text: String(value) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) =>
          step(event.nativeEvent.actionName === 'increment' ? 1 : -1)
        }
        style={[styles.stepperBody, { backgroundColor: colors.card }]}
        testID={testID}
      >
        <StepButton
          symbol={MINUS}
          label={t('repeat.fewer')}
          disabled={value <= min}
          onPress={() => step(-1)}
          testID={`${testID}-minus`}
        />
        <AppText
          variant="title2"
          align="center"
          style={[styles.stepperValue, ltrFigure]}
          testID={`${testID}-value`}
        >
          {value}
        </AppText>
        <StepButton
          symbol={PLUS}
          label={t('repeat.more')}
          disabled={value >= max}
          onPress={() => step(1)}
          testID={`${testID}-plus`}
        />
      </View>
    </View>
  );
}

function StepButton({
  symbol,
  label,
  disabled,
  onPress,
  testID,
}: {
  symbol: IconSymbol;
  label: string;
  disabled: boolean;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.stepButton,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Icon symbol={symbol} textStyle="headline" color="actionInk" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingTop: spacing.s5, rowGap: spacing.s5 },
  range: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.s2,
    paddingHorizontal: layout.screenMargin,
  },
  to: { height: layout.touchTarget + spacing.s3, justifyContent: 'center' },
  stepper: { flex: 1, rowGap: spacing.s2 },
  stepperBody: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.m,
    minHeight: layout.touchTarget + spacing.s3,
  },
  stepperValue: { flex: 1 },
  stepButton: {
    width: layout.touchTarget,
    minHeight: layout.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  question: { paddingHorizontal: layout.screenMargin, rowGap: spacing.s2 },
  sayBack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
    marginHorizontal: layout.screenMargin,
    paddingTop: spacing.s4,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sayBackWords: { flex: 1, rowGap: spacing.s1 / 2 },
  foot: { paddingHorizontal: layout.screenMargin, rowGap: spacing.s4 },
  pressed: { opacity: stateOpacity.pressed },
  disabled: { opacity: stateOpacity.disabled },
});
