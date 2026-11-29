import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { Understanding, UnderstandingTopic } from '@/domain/understanding';
import { useGenderedTranslation } from '@/features/gender';
import {
  ActionButton,
  AppText,
  getWritingDirection,
  Icon,
  layout,
  pieceSizes,
  spacing,
  stateOpacity,
  SurahNameCartouche,
  textStyles,
  useColors,
  useElevation,
  type IconSymbol,
} from '@/ui';

import { contentLanguageOf, factWords, surahNameIn } from './understand-words';
import type { UnderstandingModel } from './use-understanding';

/** "Écouter à nouveau" opens the microphone again: the microphone, not a play symbol. */
const LISTEN_AGAIN: IconSymbol = { ios: 'mic.fill', android: 'mic' };
const CHEVRON: IconSymbol = { ios: 'chevron.forward', android: 'chevron_right' };
/** Why it came down: an open book, its pages (the mockup's `book.pages` family). */
const TOPIC_SYMBOLS: Readonly<Record<UnderstandingTopic, IconSymbol>> = {
  revelation: { ios: 'book.pages', android: 'menu_book' },
  story: { ios: 'scroll', android: 'history_edu' },
};

export interface UnderstandSheetProps {
  readonly model: UnderstandingModel;
  /** The verse the passage starts at: "Lire depuis le verset 10". */
  readonly verse: number;
  /**
   * The most height it takes: at the largest text sizes its rows scroll inside it, so that the
   * verse keeps its place above (layout.md › Adaptability).
   */
  readonly maxHeight: number;
  /** The space kept under the last row: the home indicator's. */
  readonly bottomInset: number;
  readonly onReadFrom: () => void;
  readonly onReadSurah: () => void;
  readonly onListenAgain: () => void;
  readonly onOpenTopic: (topic: UnderstandingTopic) => void;
  readonly onOpenSources: () => void;
}

/**
 * "Comprendre ce passage" (maquette du 28 novembre 2026, approved by the owner; D56): the sheet
 * that rises under the passage found. The surah in its cartouche and its name, three facts from
 * the mushaf's data, then the four ways on: read from the passage (the one prominent button,
 * buttons.md › Style), beside the microphone that listens again; the whole surah from its start
 * (tonal, quieter); why it came down and the story of the passage, two cards that lead to a page
 * (a forward chevron, lists-and-tables.md › Mobile). A card whose summary is not reviewed yet
 * stays (nothing is hidden) but is drawn quieter, and says so in words, never by colour alone
 * (accessibility.md › Vision).
 *
 * Not a system sheet: it does not move, so it has no grabber (sheets.md › Mobile: the grabber
 * says a sheet can be resized; SKILLS.md, deviation 202).
 */
export function UnderstandSheet({
  model,
  verse,
  maxHeight,
  bottomInset,
  onReadFrom,
  onReadSurah,
  onListenAgain,
  onOpenTopic,
  onOpenSources,
}: UnderstandSheetProps) {
  const { t, i18n } = useGenderedTranslation('listening');
  const colors = useColors();
  const shadow = useElevation('sheet');
  const { facts } = model;
  const name = surahNameIn(facts, i18n.language);
  const facts3 = factWords(facts, t);
  // From verse 1, "Lire depuis le verset 1" already reads the whole surah: one button, not two.
  const showsWholeSurah = verse > 1;
  return (
    <View
      testID="understand-sheet"
      style={[
        styles.sheet,
        { backgroundColor: colors.understandSheet, boxShadow: shadow, maxHeight },
      ]}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: bottomInset }]}
        alwaysBounceVertical={false}
      >
        <View style={styles.identity}>
          <SurahNameCartouche name={facts.nameArabic} testID="understand-cartouche" />
          <View style={styles.names}>
            <AppText variant="title2" color="ink">
              {t('understand.name', { name })}
            </AppText>
            <AppText variant="subhead" color="inkSecondary">
              {t('understand.surahNumber', { number: facts.surah })}
            </AppText>
          </View>
        </View>

        <View style={[styles.facts, { borderColor: colors.understandHairline }]}>
          {facts3.map((fact, index) => (
            <View
              key={fact.key}
              accessible
              accessibilityLabel={t('understand.facts.spoken', {
                label: fact.label,
                value: fact.value,
              })}
              testID={`understand-fact-${fact.key}`}
              style={[
                styles.fact,
                fact.key === 'pages' ? styles.factWide : null,
                index === 0
                  ? styles.factFirst
                  : {
                      borderStartWidth: StyleSheet.hairlineWidth,
                      borderColor: colors.understandHairline,
                    },
              ]}
            >
              <AppText variant="footnote" color="inkSecondary">
                {fact.label}
              </AppText>
              <AppText variant="headline" color="ink">
                {fact.value}
              </AppText>
            </View>
          ))}
        </View>

        <View style={styles.sourceLine}>
          <AppText variant="footnote" color="inkSecondary">
            {t('understand.classification')}
            {' · '}
          </AppText>
          <Pressable
            accessibilityRole="link"
            accessibilityHint={t('understand.sourcesHint')}
            onPress={onOpenSources}
            hitSlop={SOURCES_HIT_SLOP}
            testID="understand-sources"
            style={({ pressed }) => (pressed ? styles.pressed : null)}
          >
            <AppText variant="footnoteEmphasized" color="actionTint">
              {t('understand.sources')}
            </AppText>
          </Pressable>
        </View>

        <View style={styles.actions}>
          <View style={styles.firstRow}>
            <ActionButton
              label={t('understand.readFrom', { verse })}
              onPress={onReadFrom}
              grows
              testID="understand-read-from"
            />
            <ActionButton
              variant="tonal"
              symbol={LISTEN_AGAIN}
              accessibilityLabel={t('actions.listenAgain')}
              onPress={onListenAgain}
              fullWidth={false}
              testID="listening-again"
            />
          </View>
          {showsWholeSurah ? (
            <ActionButton
              variant="tonal"
              label={t('understand.readSurah')}
              onPress={onReadSurah}
              testID="understand-read-surah"
            />
          ) : null}
          <View style={styles.choices}>
            <TopicChoice
              topic="revelation"
              understanding={model.topics.revelation}
              onPress={() => onOpenTopic('revelation')}
            />
            <TopicChoice
              topic="story"
              understanding={model.topics.story}
              onPress={() => onOpenTopic('story')}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

/** Room around the footnote link, so that its target is 44 points tall (accessibility.md › Mobility). */
const SOURCES_SLOP_HEIGHT = (layout.touchTarget - textStyles.footnote.lineHeight) / 2;
const SOURCES_HIT_SLOP = {
  top: SOURCES_SLOP_HEIGHT,
  bottom: SOURCES_SLOP_HEIGHT,
  left: spacing.sm,
  right: spacing.sm,
};

function TopicChoice({
  topic,
  understanding,
  onPress,
}: {
  topic: UnderstandingTopic;
  understanding: Understanding;
  onPress: () => void;
}) {
  const { t, i18n } = useGenderedTranslation('listening');
  const colors = useColors();
  const shadow = useElevation('choice');
  const isReady = understanding.status === 'ready';
  const title = t(`understand.topics.${topic}`);
  const status = !isReady
    ? t('understand.inReviewShort')
    : topic === 'story'
      ? (understanding.entry.title?.[contentLanguageOf(i18n.language)] ?? '')
      : t('understand.withSource');
  const mirrorsChevron = Platform.OS !== 'ios' && getWritingDirection() === 'rtl';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('understand.choiceSpoken', { title, status })}
      onPress={onPress}
      testID={`understand-topic-${topic}`}
      style={({ pressed }) => [
        styles.choice,
        isReady
          ? {
              backgroundColor: colors.understandChoice,
              borderColor: colors.understandChoiceEdge,
              borderWidth: StyleSheet.hairlineWidth,
              boxShadow: shadow,
            }
          : { borderColor: colors.understandHairline, borderWidth: layout.outlineWidth },
        pressed ? styles.pressed : null,
      ]}
    >
      <View style={styles.choiceTop}>
        <Icon
          symbol={TOPIC_SYMBOLS[topic]}
          textStyle="title2"
          color={isReady ? 'ornament' : 'inkSecondary'}
        />
        <View style={[styles.chevron, mirrorsChevron ? styles.mirrored : null]}>
          <Icon symbol={CHEVRON} textStyle="footnote" color="inkSecondary" />
        </View>
      </View>
      <View>
        <AppText variant="subheadEmphasized" color="ink">
          {title}
        </AppText>
        <AppText
          variant="footnote"
          color="inkSecondary"
          testID={`understand-topic-${topic}-status`}
        >
          {status}
        </AppText>
      </View>
    </Pressable>
  );
}

const SHEET_SIDE = spacing.md + spacing.xs;

const styles = StyleSheet.create({
  sheet: {
    borderTopStartRadius: pieceSizes.sheetRadius,
    borderTopEndRadius: pieceSizes.sheetRadius,
  },
  scroll: { flexGrow: 0 },
  content: { paddingTop: spacing.md + spacing.xs, paddingHorizontal: SHEET_SIDE },
  identity: { flexDirection: 'row', alignItems: 'center', columnGap: layout.controlGap },
  names: { flex: 1, minWidth: 0 },
  facts: {
    flexDirection: 'row',
    marginTop: layout.controlGap,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  // Each column takes the room of its words, then shares what is left: "Mecquoise" and
  // "293 à 304" never break (the mockup's `1fr 1fr 1.25fr` assumed SF's widths).
  fact: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', paddingHorizontal: layout.controlGap },
  factWide: { flexGrow: 1.25 },
  factFirst: { paddingStart: 0 },
  sourceLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  actions: { marginTop: layout.controlGap, rowGap: spacing.sm + spacing.xs / 2 },
  firstRow: { flexDirection: 'row', alignItems: 'center', columnGap: spacing.sm + spacing.xs / 2 },
  choices: { flexDirection: 'row', columnGap: spacing.sm + spacing.xs / 2 },
  choice: {
    flex: 1,
    minWidth: 0,
    minHeight: pieceSizes.choiceMinHeight,
    borderRadius: pieceSizes.choiceRadius,
    paddingVertical: layout.controlGap,
    paddingHorizontal: spacing.md - spacing.xs / 2,
    justifyContent: 'space-between',
    rowGap: spacing.xs,
  },
  choiceTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  chevron: { paddingTop: spacing.xs },
  mirrored: { transform: [{ scaleX: -1 }] },
  pressed: { opacity: stateOpacity.pressed },
});
