import { createQuranStructure } from '@/domain/quran';

import structureFile from '../../../../assets/data/structure.json';
import {
  FIXTURE_DRAFT,
  FIXTURE_REFERENCE,
  FIXTURE_REVELATION_RANGE,
  FIXTURE_REVELATION_SURAH,
  FIXTURE_STORY_RANGE,
} from '../__fixtures__/entries';
import { entryProblems, findUnderstanding, isShownIn, scopeVerses } from '../entry-rules';
import type { UnderstandingEntry } from '../types';

const structure = createQuranStructure(structureFile);
const verseCountOf = (surah: number) => structure.surah(surah).verseCount;
const kahf10 = { surah: 18, verse: 10 };

describe('entryProblems: what keeps an entry out of the app', () => {
  it('finds nothing wrong with a complete reviewed entry, nor with a complete draft', () => {
    expect(entryProblems(FIXTURE_REVELATION_SURAH, verseCountOf)).toEqual([]);
    expect(entryProblems(FIXTURE_STORY_RANGE, verseCountOf)).toEqual([]);
    expect(entryProblems(FIXTURE_DRAFT, verseCountOf)).toEqual([]);
  });

  it('refuses an empty id', () => {
    expect(entryProblems({ ...FIXTURE_DRAFT, id: ' ' }, verseCountOf)).toContain('id-empty');
  });

  it.each([0, 115, 1.5])('refuses surah %s', (surah) => {
    const entry: UnderstandingEntry = { ...FIXTURE_DRAFT, scope: { surah, verses: 'whole-surah' } };
    expect(entryProblems(entry, verseCountOf)).toEqual(['surah-out-of-range']);
  });

  it('refuses verses past the end of the surah, before verse 1, or not whole numbers', () => {
    for (const verses of [
      { first: 1, last: 111 },
      { first: 0, last: 3 },
      { first: 2.5, last: 3 },
    ]) {
      const entry: UnderstandingEntry = { ...FIXTURE_DRAFT, scope: { surah: 18, verses } };
      expect(entryProblems(entry, verseCountOf)).toContain('verses-out-of-range');
    }
  });

  it('refuses a range that ends before it starts', () => {
    const entry: UnderstandingEntry = {
      ...FIXTURE_DRAFT,
      scope: { surah: 18, verses: { first: 26, last: 9 } },
    };
    expect(entryProblems(entry, verseCountOf)).toEqual(['verses-reversed']);
  });

  it('wants a title for a story, and none for a reason of revelation', () => {
    expect(entryProblems({ ...FIXTURE_STORY_RANGE, title: null }, verseCountOf)).toContain(
      'title-missing',
    );
    expect(entryProblems({ ...FIXTURE_STORY_RANGE, title: { fr: '' } }, verseCountOf)).toContain(
      'title-missing',
    );
    expect(
      entryProblems({ ...FIXTURE_REVELATION_SURAH, title: { fr: 'x' } }, verseCountOf),
    ).toContain('title-not-expected');
  });

  it('wants a summary in at least one language, and no empty paragraph', () => {
    expect(entryProblems({ ...FIXTURE_DRAFT, summary: {} }, verseCountOf)).toContain(
      'summary-empty',
    );
    expect(entryProblems({ ...FIXTURE_DRAFT, summary: { fr: [] } }, verseCountOf)).toContain(
      'summary-empty',
    );
    expect(
      entryProblems({ ...FIXTURE_DRAFT, summary: { fr: ['ok', '  '] } }, verseCountOf),
    ).toContain('summary-empty');
  });

  it('wants at least one reference, each with work, author, edition and pages', () => {
    expect(entryProblems({ ...FIXTURE_DRAFT, references: [] }, verseCountOf)).toContain(
      'references-missing',
    );
    for (const field of ['work', 'author', 'edition', 'pages'] as const) {
      const entry = { ...FIXTURE_DRAFT, references: [{ ...FIXTURE_REFERENCE, [field]: '' }] };
      expect(entryProblems(entry, verseCountOf)).toContain('reference-incomplete');
    }
  });

  it('wants the reviewer and a real day once reviewed', () => {
    expect(entryProblems({ ...FIXTURE_REVELATION_SURAH, reviewer: null }, verseCountOf)).toContain(
      'reviewer-missing',
    );
    expect(entryProblems({ ...FIXTURE_REVELATION_SURAH, reviewer: ' ' }, verseCountOf)).toContain(
      'reviewer-missing',
    );
    for (const reviewedOn of [null, '28/11/2026', '2026-02-30']) {
      expect(entryProblems({ ...FIXTURE_REVELATION_SURAH, reviewedOn }, verseCountOf)).toContain(
        'review-date-invalid',
      );
    }
  });

  it('refuses a reviewer or a review day on an entry not marked reviewed', () => {
    expect(entryProblems({ ...FIXTURE_DRAFT, reviewer: 'Someone' }, verseCountOf)).toEqual([
      'review-without-flag',
    ]);
    expect(entryProblems({ ...FIXTURE_DRAFT, reviewedOn: '2026-11-28' }, verseCountOf)).toEqual([
      'review-without-flag',
    ]);
  });
});

describe('isShownIn: an entry is shown only reviewed, complete, and written in that language', () => {
  it('shows a reviewed entry in each language it is written in', () => {
    expect(isShownIn(FIXTURE_STORY_RANGE, 'fr', verseCountOf)).toBe(true);
    expect(isShownIn(FIXTURE_STORY_RANGE, 'en', verseCountOf)).toBe(true);
  });

  it('does not show it in a language it is not written in yet', () => {
    expect(isShownIn(FIXTURE_STORY_RANGE, 'ar', verseCountOf)).toBe(false);
  });

  it('does not show a story whose title is missing in that language', () => {
    const entry: UnderstandingEntry = { ...FIXTURE_STORY_RANGE, title: { en: 'x' } };
    expect(isShownIn(entry, 'fr', verseCountOf)).toBe(false);
  });

  it('never shows a draft', () => {
    expect(isShownIn(FIXTURE_DRAFT, 'fr', verseCountOf)).toBe(false);
  });

  it('never shows an entry with a problem, even marked reviewed', () => {
    expect(isShownIn({ ...FIXTURE_REVELATION_SURAH, references: [] }, 'fr', verseCountOf)).toBe(
      false,
    );
  });
});

describe('scopeVerses', () => {
  it('gives the whole surah as 1 to its last verse', () => {
    expect(scopeVerses(FIXTURE_REVELATION_SURAH.scope, verseCountOf)).toEqual({
      first: 1,
      last: 110,
    });
  });

  it('gives a range as written', () => {
    expect(scopeVerses(FIXTURE_STORY_RANGE.scope, verseCountOf)).toEqual({ first: 9, last: 26 });
  });
});

describe('findUnderstanding: the summary for a topic at a verse', () => {
  const all = [
    FIXTURE_DRAFT,
    FIXTURE_REVELATION_SURAH,
    FIXTURE_REVELATION_RANGE,
    FIXTURE_STORY_RANGE,
  ];

  it('is in review when there is no entry at all (the app ships empty)', () => {
    expect(findUnderstanding([], 'revelation', kahf10, 'fr', verseCountOf)).toEqual({
      status: 'in-review',
    });
    expect(findUnderstanding([], 'story', kahf10, 'ar', verseCountOf)).toEqual({
      status: 'in-review',
    });
  });

  it('finds the entry of the topic whose scope holds the verse', () => {
    expect(findUnderstanding(all, 'story', kahf10, 'fr', verseCountOf)).toEqual({
      status: 'ready',
      entry: FIXTURE_STORY_RANGE,
    });
  });

  it('holds both ends of a range', () => {
    for (const verse of [9, 26]) {
      const found = findUnderstanding(all, 'story', { surah: 18, verse }, 'fr', verseCountOf);
      expect(found.status).toBe('ready');
    }
    for (const verse of [8, 27]) {
      const found = findUnderstanding(all, 'story', { surah: 18, verse }, 'fr', verseCountOf);
      expect(found.status).toBe('in-review');
    }
  });

  it('prefers the narrowest scope: verses over the whole surah', () => {
    const at23 = findUnderstanding(all, 'revelation', { surah: 18, verse: 23 }, 'fr', verseCountOf);
    expect(at23).toEqual({ status: 'ready', entry: FIXTURE_REVELATION_RANGE });
    expect(findUnderstanding(all, 'revelation', kahf10, 'fr', verseCountOf)).toEqual({
      status: 'ready',
      entry: FIXTURE_REVELATION_SURAH,
    });
  });

  it('keeps the list order between two scopes of the same width', () => {
    const twin: UnderstandingEntry = { ...FIXTURE_REVELATION_SURAH, id: 'fixture-twin' };
    const found = findUnderstanding(
      [twin, FIXTURE_REVELATION_SURAH],
      'revelation',
      kahf10,
      'fr',
      verseCountOf,
    );
    expect(found).toEqual({ status: 'ready', entry: twin });
  });

  it('is in review for another surah, and for a draft', () => {
    expect(
      findUnderstanding(all, 'revelation', { surah: 3, verse: 1 }, 'fr', verseCountOf),
    ).toEqual({ status: 'in-review' });
    expect(
      findUnderstanding(all, 'revelation', { surah: 2, verse: 1 }, 'fr', verseCountOf),
    ).toEqual({ status: 'in-review' });
  });

  it('is in review in a language the entry is not written in yet', () => {
    expect(findUnderstanding(all, 'story', kahf10, 'ar', verseCountOf)).toEqual({
      status: 'in-review',
    });
  });
});
