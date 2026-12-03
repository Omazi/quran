import {
  editorNoteParagraphs,
  footnoteLines,
  paragraphsOf,
  separateIntroduction,
  sharedCommentarySpans,
  type IntroductionRule,
} from '../commentary-layout';

// Every text below is a [FIXTURE], cut on the shapes of the real files (Ibn Kathir of the Tafsir
// Center, Rashid Maach of QuranEnc), never copied from them.

describe('sharedCommentarySpans: the verses a tafsir explains together', () => {
  const text = (value: string) => ({ text: value, footnotes: null });

  it('marks neighbours that carry the very same text, and only them', () => {
    expect(
      sharedCommentarySpans([text('a'), text('b'), text('b'), text('b'), text('c'), null]),
    ).toEqual([
      null,
      { first: 2, last: 4 },
      { first: 2, last: 4 },
      { first: 2, last: 4 },
      null,
      null,
    ]);
  });

  it('never joins verses that say nothing, nor the same text far apart', () => {
    expect(sharedCommentarySpans([null, null, text('a'), text('b'), text('a')])).toEqual([
      null,
      null,
      null,
      null,
      null,
    ]);
  });
});

describe('separateIntroduction: the opening of a tafsir set apart from the first verse', () => {
  const RULE: IntroductionRule = {
    verse: { surah: 1, verse: 1 },
    startsWith: 'مقدمة مفيدة',
    separator: '\r\n***\r\n',
  };

  it('cuts at the separator, both parts untouched', () => {
    expect(
      separateIntroduction('مقدمة مفيدة [FIXTURE] أ\r\nب\r\n***\r\nبسم الله [FIXTURE] ج', RULE, {
        surah: 1,
        verse: 1,
      }),
    ).toEqual({ introduction: 'مقدمة مفيدة [FIXTURE] أ\r\nب', text: 'بسم الله [FIXTURE] ج' });
  });

  it('leaves any other verse, or a text that does not open with the introduction, whole', () => {
    const other = 'مقدمة مفيدة [FIXTURE]\r\n***\r\nد';
    expect(separateIntroduction(other, RULE, { surah: 1, verse: 2 })).toEqual({
      introduction: null,
      text: other,
    });
    expect(separateIntroduction('[FIXTURE] هـ\r\n***\r\nو', RULE, { surah: 1, verse: 1 })).toEqual({
      introduction: null,
      text: '[FIXTURE] هـ\r\n***\r\nو',
    });
    expect(separateIntroduction('مقدمة مفيدة بلا فاصل', RULE, { surah: 1, verse: 1 })).toEqual({
      introduction: null,
      text: 'مقدمة مفيدة بلا فاصل',
    });
  });
});

describe('paragraphsOf and footnoteLines: lines kept, nothing rewritten', () => {
  it('splits on the line breaks of the source, Windows ones included, and drops blank lines', () => {
    expect(paragraphsOf('[FIXTURE] أ\r\n\r\nب \nج')).toEqual(['[FIXTURE] أ', 'ب ', 'ج']);
  });

  it('gives each note of a verse on its own line', () => {
    expect(footnoteLines('[1] [FIXTURE] Une note.\n[2] Une autre.')).toEqual([
      '[1] [FIXTURE] Une note.',
      '[2] Une autre.',
    ]);
  });
});

describe('editorNoteParagraphs: the notes of the editor of Ibn Kathir (between ¬ and ¥)', () => {
  const plain = (text: string) => ({ text, isNote: false });
  const note = (text: string) => ({ text, isNote: true });

  it('marks what is inside the signs as a note and leaves the signs out of the runs', () => {
    expect(editorNoteParagraphs('(القراء) ¬في (ك): "القرأة".¥ السبعة')).toEqual([
      [plain('(القراء) '), note('في (ك): "القرأة".'), plain(' السبعة')],
    ]);
  });

  it('keeps a note inside a note in the note', () => {
    expect(editorNoteParagraphs('أ¬ب¬ج¥د¥هـ')).toEqual([[plain('أ'), note('بجد'), plain('هـ')]]);
  });

  it('follows a note over a line break, and keeps the source lines as paragraphs', () => {
    expect(editorNoteParagraphs('أ ¬ب\r\nج¥ د\r\n\r\nهـ')).toEqual([
      [plain('أ '), note('ب')],
      [note('ج'), plain(' د')],
      [plain('هـ')],
    ]);
  });

  it('shows a text whose signs do not pair up exactly as stored, signs included', () => {
    expect(editorNoteParagraphs('أ¬ب\nج')).toEqual([[plain('أ¬ب')], [plain('ج')]]);
    // Line by line then: the lines whose signs pair up keep their notes marked.
    expect(editorNoteParagraphs('أ¬ب¥\nج¥')).toEqual([[plain('أ'), note('ب')], [plain('ج¥')]]);
    expect(editorNoteParagraphs('أ¥ب')).toEqual([[plain('أ¥ب')]]);
  });

  it('gives a plain text as one run a paragraph', () => {
    expect(editorNoteParagraphs('[FIXTURE] نص')).toEqual([[plain('[FIXTURE] نص')]]);
  });
});
