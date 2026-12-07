/**
 * Ibn Kathir without the notes of his modern editor (owner's choice, D130).
 *
 * The Tafsir Center's base (Release `data-ibn-kathir-ar-v1`) carries, inside Ibn Kathir's text,
 * the critical apparatus of the printed edition it was taken from: manuscript variants, references,
 * judgements on the hadith, written between « ¬ » and « ¥ » (33 534 notes, 22 % of the text). The
 * text of Ibn Kathir (d. 774 H) is free; nothing says the notes are. They are taken out when a file
 * is read, so that no path of the app (screen, VoiceOver, any later copy or share) can show them,
 * whether the phone holds a file of v1 or a file already without notes (the rule then changes
 * nothing). tools/understanding-data/without_notes.py applies the same rule to write those files:
 * keep both in step (both tests run __fixtures__/editor-notes-cases.json; on 6 December 2026 the
 * two gave the same text for the 6 236 verses of v1, D130).
 *
 * The rule, in order:
 * 1. Web markup: `<br>` is a line break, `&nbsp;` a space.
 * 2. A note runs from « ¬ » to the next « ¥ » and is taken out, line breaks inside it included.
 *    Notes never nest. When the signs do not pair up, in doubt what could be a note is not shown,
 *    and the author's text is only ever cut at a sign:
 *    - a « ¬ » followed by a space or « ) » opens nothing: it is a stray sign, dropped alone (with
 *      its empty parentheses when it stands in « (¬) »);
 *    - a note still open when the next « ¬ » comes ends there (its « ¥ » was lost); the next note
 *      and the rest of its sentence, which may hang on the hidden passage, are hidden with it;
 *    - a note still open at the end of the text ends with the text;
 *    - a « ¥ » with no note open hides what precedes it on its line, back to the last note.
 *    What these last three hide may be the author's: « […] », the mark of an omission in scholarly
 *    editions, stands in its place (once, with one space before it), so that the reader knows
 *    something is missing there and no sentence seems whole when it is not (coordinator, D130).
 *    A stray sign hides nothing, and a closed note is the editor's: no mark for them.
 * 3. The note calls left in the text, outside the Quran's braces { }: a number in parentheses
 *    right after « ] », « ) » or quotes; at the start of a line before « [ » or « ( »; after a word
 *    written without vowel signs and before a punctuation mark or the end of the line (except after
 *    « رقم », « الآية », « آية », where it is a verse number); and « [*] », « (*) ».
 * 4. Where something was taken out, no space is left before a punctuation mark or a line break,
 *    nor at the start of a line, nor twice between two words. Nothing else is touched.
 */

const NOTE_OPEN = '¬';
const NOTE_CLOSE = '¥';
const LINE_BREAK = '\r\n';
/** The mark of an omission in scholarly editions, put where the rule of last resort hides text. */
export const OMISSION = '[…]';

/** The text without the editor's notes, their calls and the web markup (D130). */
export function withoutEditorNotes(text: string): string {
  if (!/[¬¥&<*]|\(\d{1,2}\)/.test(text)) return text;
  return withoutNoteCalls(withoutNotes(withoutMarkup(text)));
}

const BREAK_TAG = /(?:[ \t]|&nbsp;)*<br\s*\/?>(?:[ \t]|&nbsp;)*/gi;
const NBSP_RUN = /[ \t]*(?:&nbsp;[ \t]*)+/gi;

function withoutMarkup(text: string): string {
  return text.replace(BREAK_TAG, LINE_BREAK).replace(NBSP_RUN, ' ');
}

/** A mark that closes what comes before it: no space is left in front of it. */
const CLOSING = /^[.,،؛;:!?؟)\]}»"\r\n]/;
const TRAILING_SPACES = /[ \t]+$/;
const OPEN_EDGE = /(?:^|[ \t\n([])$/;

function withoutNotes(text: string): string {
  let kept = '';
  let lastCut = 0;
  let at = 0;
  /** Joins what is kept to the text that resumes at `next`; returns where reading goes on. */
  /** Puts the mark of an omission, « […] », where a passage of unknown author was hidden. */
  const markOmission = () => {
    if (kept !== '' && !/[ \t\n]$/.test(kept)) kept += ' ';
    kept += OMISSION;
  };
  const seam = (next: number): number => {
    let resume = next;
    const following = text.slice(resume, resume + 1);
    if (following === '' || CLOSING.test(following)) {
      kept = kept.replace(TRAILING_SPACES, '');
    } else if (OPEN_EDGE.test(kept)) {
      while (text[resume] === ' ' || text[resume] === '\t') resume += 1;
    }
    lastCut = kept.length;
    return resume;
  };
  while (at < text.length) {
    const character = text[at] as string;
    if (character === NOTE_OPEN) {
      const after = text[at + 1];
      if (after === ')' && kept.endsWith('(')) {
        kept = kept.slice(0, -1);
        at = seam(at + 2);
      } else if (after === ' ' || after === ')') {
        at = seam(at + 1);
      } else {
        let end = at + 1;
        while (end < text.length && text[end] !== NOTE_OPEN && text[end] !== NOTE_CLOSE) end += 1;
        if (text[end] === NOTE_CLOSE) {
          at = seam(end + 1);
        } else {
          kept = kept.replace(TRAILING_SPACES, '');
          markOmission();
          at = seam(end < text.length ? endOfDependentSentence(text, end) : end);
        }
      }
    } else if (character === NOTE_CLOSE) {
      kept = kept.slice(0, Math.max(kept.lastIndexOf('\n') + 1, lastCut));
      markOmission();
      at = seam(at + 1);
    } else {
      kept += character;
      at += 1;
    }
  }
  return kept;
}

const SENTENCE_END = new Set(['.', '؟', '!', '?', '\r', '\n', '{']);

/**
 * Where the sentence that follows a hidden passage ends: the note that opens at `from` is skipped,
 * then the words up to the end of the sentence (a full stop, a question or exclamation mark, a line
 * break; or before a quotation of the Quran, which is never cut), notes inside them included. They
 * may hang on what was hidden (« وهكذا قال … », « likewise said … », 19:56): in doubt, they are
 * hidden with it, inside the same « […] ».
 */
function endOfDependentSentence(text: string, from: number): number {
  let at = from;
  let inNote = false;
  while (at < text.length) {
    const character = text[at] as string;
    if (character === NOTE_OPEN) inNote = true;
    else if (character === NOTE_CLOSE) inNote = false;
    else if (!inNote && SENTENCE_END.has(character)) return at;
    at += 1;
  }
  return at;
}

/** A replacement of calls: the regular expression, and what it keeps of each match. */
interface CallPattern {
  readonly pattern: RegExp;
  /** The part of the match before the call (kept), whose end is where the call stands. */
  readonly keep: (match: string, ...groups: string[]) => string;
}

const NOT_A_CALL_AFTER = new Set(['رقم', 'الآية', 'آية']);

const CALLS: readonly CallPattern[] = [
  // After a bracket, a parenthesis or quotes: « العابد] (2) », « (من) (2) », « الوسوسة" (1) ».
  { pattern: /([\])"])[ \t]*\(\d{1,2}\)/g, keep: (_match, before = '') => before },
  // At the start of a line, before a bracket or a parenthesis: « (19) [وخمسة ».
  { pattern: /(^|\n)[ \t]*\(\d{1,2}\)[ \t]+(?=[[(])/g, keep: (_match, start = '') => start },
  // After a word without vowel signs, before a punctuation mark or the end of the line.
  {
    pattern: /(^|[ \t])([ء-غـ-ي]+) \(\d{1,2}\)(?=[.،؛:]|\r|\n|$)/g,
    keep: (match, edge = '', word = '') => (NOT_A_CALL_AFTER.has(word) ? match : edge + word),
  },
  // The calls of the notes of the preparer of the digital edition.
  { pattern: /(^|\n)[ \t]*(?:\[\*\]|\(\*\))[ \t]*/g, keep: (_match, start = '') => start },
  { pattern: /[ \t]*(?:\[\*\]|\(\*\))/g, keep: () => '' },
];

/** For each place of the text, true when it stands inside the Quran's braces { }. */
function insideBraces(text: string): readonly boolean[] {
  const inside: boolean[] = [];
  let depth = 0;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '{') depth += 1;
    inside.push(depth > 0);
    if (character === '}') depth = Math.max(0, depth - 1);
  }
  return inside;
}

function withoutNoteCalls(text: string): string {
  let current = text;
  for (;;) {
    let next = current;
    for (const { pattern, keep } of CALLS) {
      const braces = insideBraces(next);
      next = next.replace(pattern, (match: string, ...rest: unknown[]) => {
        const at = rest.findIndex((value) => typeof value === 'number');
        const groups = rest.slice(0, at).map((value) => (typeof value === 'string' ? value : ''));
        const offset = rest[at] as number;
        const kept = keep(match, ...groups);
        if (kept === match) return match;
        return braces[offset + kept.length] === true ? match : kept;
      });
    }
    if (next === current) return current;
    current = next;
  }
}
