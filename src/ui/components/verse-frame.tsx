import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { radius, spacing, verseSheetShapes } from '../tokens';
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

export interface CommentaryBlockProps {
  /** "Le sens", "Tafsir". */
  title: string;
  /** The text exactly as the data layer gives it. */
  text: string;
  /** The edition's own notes for the verse, exactly as given; null when it has none. */
  footnotes: string | null;
  /** The heading of the notes ("Notes"). */
  footnotesTitle: string;
  /** Source and author, every time (owner, D99). */
  credits: readonly CommentaryCreditLine[];
  /** The language of the text, so that VoiceOver reads it in that language. */
  language: string;
  testID?: string;
}

/**
 * The words of people about a verse (maquette `.gloss`): outside the frame, in the interface's
 * font even in Arabic (never the Quran's), aligned to the start edge behind a thin grey rule, and
 * signed with its source and author. Its title is a heading for VoiceOver (voiceover.md ›
 * Navigation), and the text follows the person's text size (typography.md › Supporting Dynamic
 * Type).
 */
export function CommentaryBlock({
  title,
  text,
  footnotes,
  footnotesTitle,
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
      <View style={[styles.body, { borderColor: colors.hairlineStrong }]}>
        <AppText variant="body" accessibilityLanguage={language} testID={`${testID}-text`}>
          {text}
        </AppText>
        {footnotes === null ? null : (
          <View style={styles.notes}>
            <AppText variant="footnote" emphasized color="inkSecondary">
              {footnotesTitle}
            </AppText>
            <AppText
              variant="footnote"
              color="inkSecondary"
              accessibilityLanguage={language}
              testID={`${testID}-notes`}
            >
              {footnotes}
            </AppText>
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
  credits: { flexDirection: 'row', columnGap: spacing.sm, alignItems: 'flex-start' },
  creditLines: { flex: 1 },
});
