import { useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { getWritingDirection } from '../direction';
import { layout, radius, spacing, stateOpacity, verseSheetShapes } from '../tokens';
import { useColors, useElevation } from '../use-colors';
import { AppText } from './app-text';
import { Icon } from '../native';
import type { IconSymbol } from '../native/types';

const SOURCE: IconSymbol = { ios: 'books.vertical', android: 'menu_book' };
const { frameRule, frameInnerGap, frameInnerRule, frameInnerRuleOpacity, commentaryRule } =
  verseSheetShapes;

/**
 * The frame of the Quran (maquette comprendre-ecouter, `.matn`, D99): paper inside a double gold
 * rule, like the page of a printed tafsir, where the text sits in its frame and the explanation
 * around it. It holds the Quran and nothing else, anywhere in the app: the words of people never
 * enter it (owner's rule of 3 December 2026). The rules are decoration (`goldLine` carries no
 * information); the verse inside says everything.
 */
export function VerseFrame({ children, testID }: { children: ReactNode; testID?: string }) {
  const colors = useColors();
  const shadow = useElevation('choice');
  return (
    <View
      testID={testID}
      style={[
        styles.frame,
        { backgroundColor: colors.paper, borderColor: colors.ornamentLine, boxShadow: shadow },
      ]}
    >
      <View pointerEvents="none" style={[styles.innerRule, { borderColor: colors.ornamentLine }]} />
      {children}
    </View>
  );
}

/** One line under a commentary: "Source : QuranEnc.com, version 1.2". */
export interface CommentaryCreditLine {
  readonly label: string;
  readonly value: string;
}

/** A piece of a paragraph: the author's words, or a note of the editor of the printed edition. */
export interface CommentaryRunView {
  readonly text: string;
  readonly isNote: boolean;
}

/** One paragraph of a commentary, as the source cuts its lines. */
export type CommentaryParagraph = readonly CommentaryRunView[];

export interface CommentaryBlockProps {
  /** "Le sens", "Tafsir". */
  title: string;
  /** The text exactly as the data layer gives it, in the source's own lines. */
  paragraphs: readonly CommentaryParagraph[];
  /** The edition's own notes for the verse, one per line, exactly as given; null without notes. */
  footnotes: readonly string[] | null;
  /** The heading of the notes ("Notes"). */
  footnotesTitle: string;
  /** A line above the text, such as "Commenté avec les versets 2 à 3"; null without one. */
  groupNote?: string | null;
  /** An introduction the edition keeps at this verse, folded under its title; null without one. */
  introduction?: {
    readonly title: string;
    readonly paragraphs: readonly CommentaryParagraph[];
  } | null;
  /** Source and author, every time (owner, D99). */
  credits: readonly CommentaryCreditLine[];
  /** The language of the text, so that VoiceOver reads it in that language. */
  language: string;
  testID?: string;
}

const EXPAND: IconSymbol = { ios: 'chevron.forward', android: 'chevron_right' };
const COLLAPSE: IconSymbol = { ios: 'chevron.down', android: 'expand_more' };

/**
 * The words of people about a verse (maquette `.gloss`): outside the frame, in the interface's
 * font even in Arabic (never the Quran's), aligned to the start edge behind a thin grey rule, and
 * signed with its source and author. Its title is a heading for VoiceOver (voiceover.md ›
 * Navigation), and the text follows the person's text size (typography.md › Supporting Dynamic
 * Type). The source's lines stay lines; the notes of the editor of a printed edition are in the
 * secondary ink, inside their paragraph; an introduction is folded under a disclosure row
 * (disclosure-controls.md › Disclosure triangles).
 */
export function CommentaryBlock({
  title,
  paragraphs,
  footnotes,
  footnotesTitle,
  groupNote = null,
  introduction = null,
  credits,
  language,
  testID,
}: CommentaryBlockProps) {
  const colors = useColors();
  return (
    <View style={styles.block} testID={testID}>
      <AppText variant="headline" accessibilityRole="header">
        {title}
      </AppText>
      {introduction === null ? null : (
        <Introduction
          title={introduction.title}
          paragraphs={introduction.paragraphs}
          language={language}
          testID={`${testID}-introduction`}
        />
      )}
      <View style={[styles.body, { borderColor: colors.hairlineStrong }]}>
        {groupNote === null ? null : (
          <AppText variant="footnote" emphasized color="inkSecondary" testID={`${testID}-group`}>
            {groupNote}
          </AppText>
        )}
        <Paragraphs paragraphs={paragraphs} language={language} testID={`${testID}-text`} />
        {footnotes === null ? null : (
          <View style={styles.notes} testID={`${testID}-notes`}>
            <AppText variant="footnote" emphasized color="inkSecondary">
              {footnotesTitle}
            </AppText>
            {footnotes.map((line, index) => (
              <AppText
                key={index}
                variant="footnote"
                color="inkSecondary"
                accessibilityLanguage={language}
                testID={`${testID}-note-${index}`}
              >
                {line}
              </AppText>
            ))}
          </View>
        )}
      </View>
      <View style={styles.credits}>
        <Icon symbol={SOURCE} textStyle="footnote" color="inkSecondary" />
        <View style={styles.creditLines}>
          {credits.map((line) => (
            <AppText key={line.label} variant="footnote" color="inkSecondary">
              {`${line.label} ${line.value}`}
            </AppText>
          ))}
        </View>
      </View>
    </View>
  );
}

function Paragraphs({
  paragraphs,
  language,
  testID,
}: {
  paragraphs: readonly CommentaryParagraph[];
  language: string;
  testID: string;
}) {
  const colors = useColors();
  return (
    <View style={styles.paragraphs}>
      {paragraphs.map((runs, index) => {
        const [only] = runs;
        const isPlain = runs.length === 1 && only !== undefined && !only.isNote;
        return (
          <AppText
            key={index}
            variant="body"
            accessibilityLanguage={language}
            testID={`${testID}-${index}`}
          >
            {isPlain
              ? only.text
              : runs.map((run, at) =>
                  run.isNote ? (
                    <Text key={at} style={{ color: colors.inkSecondary }}>
                      {run.text}
                    </Text>
                  ) : (
                    run.text
                  ),
                )}
          </AppText>
        );
      })}
    </View>
  );
}

function Introduction({
  title,
  paragraphs,
  language,
  testID,
}: {
  title: string;
  paragraphs: readonly CommentaryParagraph[];
  language: string;
  testID: string;
}) {
  const [isOpen, setOpen] = useState(false);
  // `chevron.forward` turns by itself on iOS; elsewhere it is mirrored in Arabic
  // (right-to-left.md › Controls).
  const mirrors = !isOpen && Platform.OS !== 'ios' && getWritingDirection() === 'rtl';
  return (
    <View style={styles.introduction}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded: isOpen }}
        onPress={() => setOpen((open) => !open)}
        testID={testID}
        style={({ pressed }) => [styles.disclosure, pressed && styles.pressed]}
      >
        <View style={mirrors ? styles.mirrored : null}>
          <Icon symbol={isOpen ? COLLAPSE : EXPAND} textStyle="subhead" color="inkSecondary" />
        </View>
        <AppText variant="subhead" emphasized style={styles.disclosureTitle}>
          {title}
        </AppText>
      </Pressable>
      {isOpen ? (
        <Paragraphs paragraphs={paragraphs} language={language} testID={`${testID}-text`} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderWidth: frameRule,
    borderRadius: radius.m,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.s3,
    paddingBottom: spacing.sm,
  },
  innerRule: {
    position: 'absolute',
    top: frameInnerGap,
    bottom: frameInnerGap,
    start: frameInnerGap,
    end: frameInnerGap,
    borderWidth: frameInnerRule,
    borderRadius: radius.m - frameInnerGap,
    opacity: frameInnerRuleOpacity,
  },
  block: { rowGap: spacing.sm },
  body: {
    borderStartWidth: commentaryRule,
    paddingStart: spacing.s3,
    rowGap: spacing.s3,
  },
  notes: { rowGap: spacing.xs },
  paragraphs: { rowGap: spacing.s3 },
  introduction: { rowGap: spacing.s3 },
  disclosure: {
    minHeight: layout.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: spacing.sm,
  },
  disclosureTitle: { flex: 1 },
  pressed: { opacity: stateOpacity.pressed },
  mirrored: { transform: [{ scaleX: -1 }] },
  credits: { flexDirection: 'row', columnGap: spacing.sm, alignItems: 'flex-start' },
  creditLines: { flex: 1 },
});
