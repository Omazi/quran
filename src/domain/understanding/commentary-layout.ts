import type { VerseRef } from '../quran';

import type { CommentaryText } from './verse-sheet';

/**
 * How the texts of the sheet of a verse are laid out (D99, « Données du 3 décembre »), without
 * ever rewriting them: a text is cut into its own lines, an introduction is set apart from the
 * first verse, and the verses a tafsir explains together are named. Every character shown is the
 * source's.
 */

/** Verses of one surah, both ends included. */
export interface VerseSpan {
  readonly first: number;
  readonly last: number;
}

/**
 * The verses a tafsir explains together. Ibn Kathir often comments on a few verses at once; the
 * Tafsir Center's base then repeats the same commentary at each of them. Neighbours with the very
 * same text are one group: each of them gets the group's span, the others null. A verse with no
 * text is never part of a group.
 */
export function sharedCommentarySpans(
  lines: readonly (CommentaryText | null)[],
): readonly (VerseSpan | null)[] {
  const spans: (VerseSpan | null)[] = lines.map(() => null);
  let start = 0;
  while (start < lines.length) {
    const text = lines[start]?.text ?? null;
    let end = start;
    while (text !== null && end + 1 < lines.length && lines[end + 1]?.text === text) end += 1;
    if (end > start) {
      const span = { first: start + 1, last: end + 1 };
      for (let index = start; index <= end; index += 1) spans[index] = span;
    }
    start = end + 1;
  }
  return spans;
}

/** Where an edition keeps an introduction inside the text of a verse. */
export interface IntroductionRule {
  readonly verse: VerseRef;
  /** The first words of the introduction, as the source writes them. */
  readonly startsWith: string;
  /** The line that ends it, as the source writes it. */
  readonly separator: string;
}

/**
 * Sets an edition's introduction apart from the commentary of the verse that carries it (Ibn
 * Kathir's « مقدمة مفيدة », stored on 1:1). Both parts are cut at the source's own separator,
 * untouched; a text that does not match the rule exactly stays whole.
 */
export function separateIntroduction(
  text: string,
  rule: IntroductionRule,
  verse: VerseRef,
): { readonly introduction: string | null; readonly text: string } {
  const whole = { introduction: null, text };
  if (verse.surah !== rule.verse.surah || verse.verse !== rule.verse.verse) return whole;
  if (!text.startsWith(rule.startsWith)) return whole;
  const cut = text.indexOf(rule.separator);
  if (cut === -1) return whole;
  return { introduction: text.slice(0, cut), text: text.slice(cut + rule.separator.length) };
}

const LINE_BREAK = /\r?\n/;

/** A text's own lines, blank ones left out. */
export function paragraphsOf(text: string): readonly string[] {
  return text.split(LINE_BREAK).filter((line) => line.trim() !== '');
}

/** The notes of a verse (« [1] … »), one per line, as the source writes them. */
export function footnoteLines(footnotes: string): readonly string[] {
  return paragraphsOf(footnotes);
}

/** A piece of a paragraph: the author's words, or a note of the editor of the printed edition. */
export interface CommentaryRun {
  readonly text: string;
  readonly isNote: boolean;
}

const NOTE_OPEN = '¬';
const NOTE_CLOSE = '¥';

/**
 * The notes of the editor in Ibn Kathir's text, paragraph by paragraph: the Tafsir Center's base
 * writes the critical apparatus of the printed edition (manuscript variants, references) between
 * « ¬ » and « ¥ », and a note may run over a line break. The signs are markup, so they are left
 * out of the runs and the note is marked; a note inside a note stays in the note. When the signs
 * of the whole text do not pair up, each line is read alone, and a line whose signs do not pair
 * up is shown as stored, signs included, rather than guessed.
 */
export function editorNoteParagraphs(text: string): readonly (readonly CommentaryRun[])[] {
  return (
    notesOver(text) ??
    paragraphsOf(text).map((line) => notesOver(line)?.[0] ?? [{ text: line, isNote: false }])
  );
}

/** The paragraphs of a text with its notes marked, or null when its signs do not pair up. */
function notesOver(text: string): CommentaryRun[][] | null {
  const paragraphs: CommentaryRun[][] = [];
  let runs: CommentaryRun[] = [];
  let current = '';
  let depth = 0;
  const flush = () => {
    if (current !== '') runs.push({ text: current, isNote: depth > 0 });
    current = '';
  };
  const endParagraph = () => {
    flush();
    if (runs.some((run) => run.text.trim() !== '')) paragraphs.push(runs);
    runs = [];
  };
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index] as string;
    if (character === NOTE_OPEN) {
      if (depth === 0) flush();
      depth += 1;
    } else if (character === NOTE_CLOSE) {
      if (depth === 0) return null;
      if (depth === 1) flush();
      depth -= 1;
    } else if (character === '\n') {
      if (current.endsWith('\r')) current = current.slice(0, -1);
      endParagraph();
    } else {
      current += character;
    }
  }
  if (depth !== 0) return null;
  endParagraph();
  return paragraphs;
}
