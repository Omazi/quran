import type { ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { VerseRef } from '@/domain/quran';
import type { UnderstandingEntry } from '@/domain/understanding';
import { useGenderedTranslation } from '@/features/gender';
import { ReaderGlass, useQuranFont } from '@/features/reader';
import {
  ActionButton,
  AppText,
  getWritingDirection,
  Icon,
  layout,
  pieceSizes,
  QuranText,
  radius,
  readerShapes,
  Screen,
  spacing,
  stateOpacity,
  SurahNameCartouche,
  useColors,
  useElevation,
  useSafeInsets,
  type IconSymbol,
} from '@/ui';

import { verseMarkText } from '../passage-words';
import { StillRosette } from '../rosette/still-rosette';
import { useVerseTexts, type LoadVerseText } from '../use-verse-texts';
import { ScrollEdgeFade } from '../views/result-layout';
import {
  contentLanguageOf,
  firstVerseOf,
  referenceWords,
  reviewDateWords,
  scopeWords,
  surahNameIn,
  topicTitle,
} from './understand-words';
import type { TopicModel } from './use-topic-model';

const BACK: IconSymbol = { ios: 'chevron.backward', android: 'arrow_back' };
const SOURCE: IconSymbol = { ios: 'books.vertical', android: 'menu_book' };
const { glassControl, glassSideInset, glassTopGap } = readerShapes;

export interface TopicScreenProps {
  readonly model: TopicModel;
  /** Reads a verse's text exactly as stored: the first verse of a story. */
  readonly loadVerseText: LoadVerseText;
  /** Opens the reader on a verse, the verse at the reading line. */
  readonly onReadFrom: (verse: VerseRef) => void;
  /** Back to the passage found. */
  readonly onBack: () => void;
}

/**
 * A page of "Comprendre ce passage" (maquette du 28 novembre 2026, D56): why the surah came down,
 * or the story of the passage. On the listening paper, under a floating glass bar like the
 * reader's (a back button and the title pill: liquid-glass.md › Where the material belongs, the
 * glass only on what floats; the text fades where it meets it, › Review checklist, 6).
 *
 * With a reviewed summary: the summary, the verses it is about, its exact references and who
 * reviewed it, then one prominent button that opens the reader there. Without one: the choice was
 * not hidden, and the page says plainly « Ce résumé est en cours de relecture. », with the still
 * rosette of the listening screen, and the two ways on. Never a made-up text.
 */
export function TopicScreen({ model, loadVerseText, onReadFrom, onBack }: TopicScreenProps) {
  const { t, i18n } = useGenderedTranslation('listening');
  const insets = useSafeInsets();
  const { facts, understanding, topic } = model;
  const name = surahNameIn(facts, i18n.language);
  const entry = understanding.status === 'ready' ? understanding.entry : null;
  const barTop = insets.top + glassTopGap;
  // The mockup's `.scroll { padding-top: 116px }`: the words start just under the bar.
  const contentTop = barTop + glassControl + spacing.xs;
  // The band of the bottom button: the button, the home indicator's room, and the fade above.
  const bottomBand = pieceSizes.actionHeight + insets.bottom + spacing.sm + spacing.xl;
  const story =
    entry !== null && topic === 'story'
      ? (entry.title?.[contentLanguageOf(i18n.language)] ?? null)
      : null;
  const bottomAction =
    entry === null ? null : topic === 'story' ? (
      <ActionButton
        label={t('understand.readThese')}
        onPress={() => onReadFrom(firstVerseOf(entry))}
        testID="topic-read-these"
      />
    ) : (
      <ActionButton
        label={t('understand.readFrom', { verse: model.verse.verse })}
        onPress={() => onReadFrom(model.verse)}
        testID="topic-read-from"
      />
    );
  return (
    <Screen background="paper" edges={[]} testID={`topic-${topic}`}>
      <ScrollView
        style={styles.fill}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: contentTop,
            paddingBottom: entry === null ? insets.bottom + spacing.xl : bottomBand + spacing.md,
          },
        ]}
        alwaysBounceVertical={false}
      >
        <AppText variant="footnoteEmphasized" color="ornament">
          {story !== null
            ? t('understand.titles.story')
            : t('understand.kicker', { name, number: facts.surah })}
        </AppText>
        <AppText variant="title1" color="ink" testID="topic-title">
          {story ?? topicTitle(topic, entry, t)}
        </AppText>
        {entry === null ? (
          <InReview model={model} name={name} onReadFrom={onReadFrom} onBack={onBack} />
        ) : (
          <Reviewed model={model} entry={entry} name={name} loadVerseText={loadVerseText} />
        )}
      </ScrollView>
      <ScrollEdgeFade edge="top" height={contentTop - spacing.sm} />
      {bottomAction === null ? null : (
        <>
          <ScrollEdgeFade edge="bottom" height={bottomBand} />
          <View style={[styles.bottomBar, { paddingBottom: insets.bottom + spacing.sm }]}>
            {bottomAction}
          </View>
        </>
      )}
      <TopBar
        top={barTop}
        title={name}
        subtitle={t(`understand.topics.${topic}`)}
        backLabel={t('actions.back')}
        onBack={onBack}
      />
    </Screen>
  );
}

/** The back button and the title pill, floating in glass (the reader's bar). */
function TopBar({
  top,
  title,
  subtitle,
  backLabel,
  onBack,
}: {
  top: number;
  title: string;
  subtitle: string;
  backLabel: string;
  onBack: () => void;
}) {
  // `chevron.backward` turns by itself on iOS; elsewhere it is mirrored in Arabic
  // (right-to-left.md › Controls).
  const mirrors = Platform.OS !== 'ios' && getWritingDirection() === 'rtl';
  return (
    <View style={[styles.topBar, { top }]}>
      <ReaderGlass>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={backLabel}
          onPress={onBack}
          testID="topic-back"
          style={({ pressed }) => [styles.glassButton, pressed ? styles.pressed : null]}
        >
          <View style={mirrors ? styles.mirrored : null}>
            <Icon symbol={BACK} textStyle="body" color="ink" />
          </View>
        </Pressable>
      </ReaderGlass>
      <View style={styles.titleRoom} pointerEvents="none">
        <ReaderGlass style={styles.titlePill}>
          <View accessible accessibilityRole="header" style={styles.titleText}>
            <AppText variant="pillTitle" color="ink" align="center" numberOfLines={1}>
              {title}
            </AppText>
            <AppText variant="footnote" color="inkSecondary" align="center" numberOfLines={1}>
              {subtitle}
            </AppText>
          </View>
        </ReaderGlass>
      </View>
    </View>
  );
}

/** The calm state of a summary not reviewed yet (the mockup's `.empty`). */
function InReview({
  model,
  name,
  onReadFrom,
  onBack,
}: {
  model: TopicModel;
  name: string;
  onReadFrom: (verse: VerseRef) => void;
  onBack: () => void;
}) {
  const { t } = useGenderedTranslation('listening');
  const { facts } = model;
  return (
    <>
      <Panel style={styles.miniHead}>
        <SurahNameCartouche name={facts.nameArabic} size="small" />
        <View style={styles.miniHeadWords}>
          <AppText variant="subheadEmphasized" color="ink">
            {t('understand.name', { name })}
          </AppText>
          <AppText variant="footnote" color="inkSecondary">
            {t('understand.verseAt', { verse: model.verse.verse, page: model.page })}
          </AppText>
        </View>
      </Panel>
      <View style={styles.inReview} testID="topic-in-review">
        <StillRosette radius={pieceSizes.inReviewRosette} />
        <AppText variant="title2" color="ink" align="center" style={styles.inReviewTitle}>
          {t('understand.inReview.title')}
        </AppText>
        <AppText variant="subhead" color="inkSecondary" align="center" style={styles.measure}>
          {t('understand.inReview.body')}
        </AppText>
        <View style={styles.inReviewActions}>
          <ActionButton
            label={t('understand.readSurahStart')}
            onPress={() => onReadFrom({ surah: facts.surah, verse: 1 })}
            testID="topic-read-surah"
          />
          <ActionButton
            variant="tonal"
            label={t('understand.backToPassage')}
            onPress={onBack}
            testID="topic-back-to-passage"
          />
        </View>
      </View>
    </>
  );
}

/** A reviewed summary, its verses, its references and its reviewer. */
function Reviewed({
  model,
  entry,
  name,
  loadVerseText,
}: {
  model: TopicModel;
  entry: UnderstandingEntry;
  name: string;
  loadVerseText: LoadVerseText;
}) {
  const { t, i18n } = useGenderedTranslation('listening');
  const paragraphs = entry.summary[contentLanguageOf(i18n.language)] ?? [];
  const scope = scopeWords(entry, model.verseCountOf, t);
  const summary = (
    <View style={styles.paragraphs} testID="topic-summary">
      {paragraphs.map((paragraph, index) => (
        <AppText key={index} variant="body" color="ink">
          {paragraph}
        </AppText>
      ))}
    </View>
  );
  const source = <SourceBlock entry={entry} />;
  if (model.topic === 'story') {
    const first = firstVerseOf(entry);
    return (
      <>
        <View style={styles.chipRow}>
          <Chip>{t('understand.range', { name, verses: scope })}</Chip>
        </View>
        <VerseBlock verse={first} name={name} loadVerseText={loadVerseText} />
        {summary}
        {source}
      </>
    );
  }
  return (
    <Panel style={styles.card} raised>
      {summary}
      <View style={styles.scopeRow}>
        <AppText variant="footnoteEmphasized" color="inkSecondary">
          {t('understand.versesConcerned')}
        </AppText>
        <AppText variant="footnote" color="ink">
          {scope}
        </AppText>
      </View>
      {source}
    </Panel>
  );
}

/** "Source", the exact references, and who reviewed the summary, on which day. */
function SourceBlock({ entry }: { entry: UnderstandingEntry }) {
  const { t, i18n } = useGenderedTranslation('listening');
  const colors = useColors();
  return (
    <View style={[styles.source, { borderColor: colors.understandHairline }]} testID="topic-source">
      <Icon symbol={SOURCE} textStyle="subhead" color="ornament" />
      <View style={styles.sourceWords}>
        <AppText variant="footnoteEmphasized" color="ink">
          {t('understand.sourceHeading')}
        </AppText>
        {entry.references.map((reference, index) => (
          <AppText key={index} variant="footnote" color="inkSecondary">
            {referenceWords(reference, t)}
          </AppText>
        ))}
        {entry.reviewer === null || entry.reviewedOn === null ? null : (
          <AppText variant="footnote" color="inkSecondary" testID="topic-reviewed-by">
            {t('understand.reviewedBy', {
              name: entry.reviewer,
              date: reviewDateWords(entry.reviewedOn, i18n.language),
            })}
          </AppText>
        )}
      </View>
    </View>
  );
}

/** The verse a story starts with, in the Quran's script, inside a thin gold double rule. */
function VerseBlock({
  verse,
  name,
  loadVerseText,
}: {
  verse: VerseRef;
  name: string;
  loadVerseText: LoadVerseText;
}) {
  const { t } = useGenderedTranslation('listening');
  const colors = useColors();
  const texts = useVerseTexts([verse], loadVerseText);
  const isFontReady = useQuranFont() === 'ready';
  const text = texts?.[0];
  return (
    <Panel style={styles.verseBlock}>
      <View pointerEvents="none" style={[styles.verseRule, { borderColor: colors.ornamentLine }]} />
      <AppText variant="footnoteEmphasized" color="inkSecondary" align="center">
        {t('understand.storyStarts')}
      </AppText>
      {
        // The verse only in the Quran font, never in another one (D19).
        text === undefined || !isFontReady ? null : (
          <QuranText
            runs={[{ text }, { text: verseMarkText(verse.verse), isVerseMark: true }]}
            variant="openingWords"
            testID="topic-first-verse"
          />
        )
      }
      <AppText variant="footnote" color="inkSecondary" align="center">
        {t('understand.verseRef', { name, verse: verse.verse })}
      </AppText>
    </Panel>
  );
}

/** A card on the paper: the sheet's surface and the mockup's thin gold edge. */
function Panel({
  children,
  style,
  raised = false,
}: {
  children: ReactNode;
  style?: object;
  raised?: boolean;
}) {
  const colors = useColors();
  const shadow = useElevation('choice');
  return (
    <View
      style={[
        styles.panel,
        {
          backgroundColor: colors.understandSheet,
          borderColor: colors.understandChoiceEdge,
        },
        raised ? { boxShadow: shadow } : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** A tonal capsule of words (the mockup's `.chip`). */
function Chip({ children }: { children: string }) {
  const colors = useColors();
  return (
    <View style={[styles.chip, { backgroundColor: colors.actionTonal }]}>
      <AppText variant="footnoteEmphasized" color="actionTint">
        {children}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, rowGap: spacing.xs },
  topBar: {
    position: 'absolute',
    start: glassSideInset,
    end: glassSideInset,
    minHeight: glassControl,
    flexDirection: 'row',
    alignItems: 'center',
  },
  // The title stays in the middle of the screen whatever the width of the back button.
  titleRoom: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: glassControl + spacing.sm,
  },
  titlePill: { minHeight: glassControl, justifyContent: 'center', maxWidth: '100%' },
  titleText: { paddingHorizontal: spacing.md + spacing.xs / 2, paddingVertical: spacing.xs / 2 },
  glassButton: {
    minWidth: glassControl,
    minHeight: glassControl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: stateOpacity.pressed },
  mirrored: { transform: [{ scaleX: -1 }] },
  panel: { borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth },
  miniHead: {
    marginTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: layout.controlGap,
    paddingVertical: spacing.sm + spacing.xs / 2,
    paddingStart: spacing.sm + spacing.xs / 2,
    paddingEnd: spacing.md - spacing.xs / 2,
  },
  miniHeadWords: { flex: 1, minWidth: 0 },
  // The still rosette carries its own halo: less air above it than the mockup's bare outline.
  inReview: { alignItems: 'center', marginTop: spacing.md + spacing.xs },
  inReviewTitle: { marginTop: spacing.md + spacing.xs },
  measure: { marginTop: spacing.sm + spacing.xs / 2, maxWidth: pieceSizes.inReviewTextWidth },
  inReviewActions: {
    alignSelf: 'stretch',
    marginTop: spacing.xl - spacing.xs / 2,
    rowGap: spacing.sm + spacing.xs / 2,
  },
  card: {
    marginTop: spacing.md + spacing.xs / 2,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md + spacing.xs / 2,
  },
  paragraphs: { rowGap: layout.controlGap, marginTop: spacing.md },
  scopeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing.sm,
    marginTop: layout.controlGap,
  },
  source: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    columnGap: layout.controlGap,
    marginTop: spacing.md - spacing.xs / 2,
    paddingTop: spacing.md - spacing.xs / 2,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sourceWords: { flex: 1, minWidth: 0, rowGap: spacing.xs / 2 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.sm },
  chip: {
    minHeight: spacing.lg + spacing.xs / 2,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm + spacing.xs / 2,
    borderRadius: radius.full,
  },
  verseBlock: {
    marginTop: spacing.md + spacing.xs / 2,
    paddingVertical: spacing.md - spacing.xs / 2,
    paddingHorizontal: spacing.md + spacing.xs / 2,
    rowGap: spacing.xs,
  },
  verseRule: {
    position: 'absolute',
    top: pieceSizes.cartouche.innerInset,
    bottom: pieceSizes.cartouche.innerInset,
    start: pieceSizes.cartouche.innerInset,
    end: pieceSizes.cartouche.innerInset,
    borderRadius: radius.xl - pieceSizes.cartouche.innerInset,
    borderWidth: StyleSheet.hairlineWidth,
    opacity: pieceSizes.cartouche.innerRuleOpacity,
  },
  bottomBar: {
    position: 'absolute',
    start: spacing.md + spacing.xs,
    end: spacing.md + spacing.xs,
    bottom: 0,
  },
});
