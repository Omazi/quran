import {
  canOpenVerseSheet,
  verseSheetBlocks,
  verseSheetParts,
  type CommentaryEdition,
  type CommentaryText,
} from '../verse-sheet';

// [FIXTURE] editions shaped like the three sources the owner chose on 3 December 2026 (D99), plus
// two that do not exist yet (a short Arabic tafsir, a French tafsir) to test the rules around them.
const HAMIDULLAH: CommentaryEdition = {
  id: 'rashid-fr',
  role: 'meaning',
  isShort: false,
  language: 'fr',
};
const PICKTHALL: CommentaryEdition = {
  id: 'pickthall-en',
  role: 'meaning',
  isShort: false,
  language: 'en',
};
const IBN_KATHIR: CommentaryEdition = {
  id: 'ibn-kathir-ar',
  role: 'tafsir',
  isShort: false,
  language: 'ar',
};
const SHORT_AR: CommentaryEdition = {
  id: 'short-ar',
  role: 'tafsir',
  isShort: true,
  language: 'ar',
};
const TAFSIR_FR: CommentaryEdition = {
  id: 'tafsir-fr',
  role: 'tafsir',
  isShort: false,
  language: 'fr',
};
const MEANING_AR: CommentaryEdition = {
  id: 'meaning-ar',
  role: 'meaning',
  isShort: false,
  language: 'ar',
};

const CHOSEN = [HAMIDULLAH, PICKTHALL, IBN_KATHIR];

describe('verseSheetParts: which parts the sheet of a verse shows (D99)', () => {
  it('French: the meaning by Rashid Maach, and no tafsir (no tafsir in French)', () => {
    expect(verseSheetParts('fr', CHOSEN)).toEqual([{ role: 'meaning', editionId: 'rashid-fr' }]);
  });

  it('English: the meaning by Pickthall, and no tafsir (no tafsir in English)', () => {
    expect(verseSheetParts('en', CHOSEN)).toEqual([{ role: 'meaning', editionId: 'pickthall-en' }]);
  });

  it('Arabic: no meaning without a short tafsir, then Ibn Kathir', () => {
    expect(verseSheetParts('ar', CHOSEN)).toEqual([{ role: 'tafsir', editionId: 'ibn-kathir-ar' }]);
  });

  it('Arabic: a short tafsir stands in place of the meaning, before the tafsir', () => {
    expect(verseSheetParts('ar', [...CHOSEN, SHORT_AR])).toEqual([
      { role: 'shortTafsir', editionId: 'short-ar' },
      { role: 'tafsir', editionId: 'ibn-kathir-ar' },
    ]);
  });

  it('Arabic: a translation into Arabic is never used as the meaning', () => {
    expect(verseSheetParts('ar', [MEANING_AR, IBN_KATHIR])).toEqual([
      { role: 'tafsir', editionId: 'ibn-kathir-ar' },
    ]);
  });

  it('French: a tafsir written in French would follow the meaning', () => {
    expect(verseSheetParts('fr', [TAFSIR_FR, ...CHOSEN])).toEqual([
      { role: 'meaning', editionId: 'rashid-fr' },
      { role: 'tafsir', editionId: 'tafsir-fr' },
    ]);
  });

  it('a short tafsir is never shown as the meaning outside Arabic', () => {
    const shortFr: CommentaryEdition = { ...SHORT_AR, id: 'short-fr', language: 'fr' };
    expect(verseSheetParts('fr', [shortFr])).toEqual([]);
  });

  it('no edition at all: no part', () => {
    expect(verseSheetParts('fr', [])).toEqual([]);
    expect(verseSheetParts('ar', [])).toEqual([]);
  });

  it('the first edition listed for a role wins', () => {
    const other: CommentaryEdition = { ...HAMIDULLAH, id: 'other-fr' };
    expect(verseSheetParts('fr', [other, HAMIDULLAH])).toEqual([
      { role: 'meaning', editionId: 'other-fr' },
    ]);
  });

  it('two editions with the same id are refused', () => {
    expect(() => verseSheetParts('fr', [HAMIDULLAH, HAMIDULLAH])).toThrow(TypeError);
  });
});

describe('verseSheetBlocks: the parts that have a text for this verse', () => {
  const parts = verseSheetParts('ar', [...CHOSEN, SHORT_AR]);
  const text = (value: string): CommentaryText => ({ text: value, footnotes: null });

  it('keeps every part that has a text, in order, with the text exactly as given', () => {
    const texts: Record<string, CommentaryText> = {
      'short-ar': text('  نص قصير  '),
      'ibn-kathir-ar': {
        text: 'نص طويل',
        footnotes: 'حاشية',
        introduction: 'مقدمة',
        sharedWith: { first: 2, last: 3 },
      },
    };
    expect(verseSheetBlocks(parts, (id) => texts[id] ?? null)).toEqual([
      {
        role: 'shortTafsir',
        editionId: 'short-ar',
        text: '  نص قصير  ',
        footnotes: null,
        introduction: null,
        sharedWith: null,
      },
      {
        role: 'tafsir',
        editionId: 'ibn-kathir-ar',
        text: 'نص طويل',
        footnotes: 'حاشية',
        introduction: 'مقدمة',
        sharedWith: { first: 2, last: 3 },
      },
    ]);
  });

  it('drops a part with no text for this verse (missing, empty or blank)', () => {
    expect(verseSheetBlocks(parts, (id) => (id === 'short-ar' ? null : text('')))).toEqual([]);
    expect(verseSheetBlocks(parts, (id) => (id === 'short-ar' ? text(' \n ') : null))).toEqual([]);
  });
});

describe('canOpenVerseSheet: the way in stays shut until it has something to show', () => {
  it('opens only with the flag on and at least one part', () => {
    expect(canOpenVerseSheet(true, [{ role: 'meaning', editionId: 'rashid-fr' }])).toBe(true);
    expect(canOpenVerseSheet(false, [{ role: 'meaning', editionId: 'rashid-fr' }])).toBe(false);
    expect(canOpenVerseSheet(true, [])).toBe(false);
  });
});
