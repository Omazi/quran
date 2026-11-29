/**
 * TEST FIXTURES ONLY. These entries are NOT religious content: every text says it is a fixture,
 * every reference is fake, and nothing here is ever bundled into the app (the app reads
 * `src/data/understanding/entries.ts`, which ships empty until the qualified person reviews the
 * team's summaries, D56). They exist so that the rules and the screens can be tested with a
 * reviewed entry, an entry still in review, and the shapes in between.
 */
import type { SourceReference, UnderstandingEntry } from '../types';

export const FIXTURE_REFERENCE: SourceReference = {
  work: '[FIXTURE] Ouvrage de test',
  author: '[FIXTURE] Auteur de test',
  edition: '[FIXTURE] Édition de test, 2000',
  volume: '1',
  pages: '1-2',
};

/** A reviewed reason of revelation for the whole of surah 18, in the three languages. */
export const FIXTURE_REVELATION_SURAH: UnderstandingEntry = {
  id: 'fixture-revelation-18',
  topic: 'revelation',
  scope: { surah: 18, verses: 'whole-surah' },
  title: null,
  summary: {
    fr: ['[FIXTURE] Paragraphe de test, pas un contenu religieux.'],
    en: ['[FIXTURE] Test paragraph, not religious content.'],
    ar: ['[FIXTURE] فقرة اختبار، ليست محتوى دينيًا.'],
  },
  references: [FIXTURE_REFERENCE],
  reviewed: true,
  reviewer: '[FIXTURE] Relecteur',
  reviewedOn: '2026-11-28',
};

/** A reviewed story over verses 9 to 26 of surah 18, written in French and English only. */
export const FIXTURE_STORY_RANGE: UnderstandingEntry = {
  id: 'fixture-story-18-9-26',
  topic: 'story',
  scope: { surah: 18, verses: { first: 9, last: 26 } },
  title: { fr: '[FIXTURE] Titre du récit', en: '[FIXTURE] Story title' },
  summary: {
    fr: ['[FIXTURE] Premier paragraphe.', '[FIXTURE] Second paragraphe.'],
    en: ['[FIXTURE] First paragraph.', '[FIXTURE] Second paragraph.'],
  },
  references: [FIXTURE_REFERENCE, { ...FIXTURE_REFERENCE, volume: null, pages: '7' }],
  reviewed: true,
  reviewer: '[FIXTURE] Relecteur',
  reviewedOn: '2026-11-28',
};

/** A narrower reason of revelation, verses 23 and 24 of surah 18, reviewed. */
export const FIXTURE_REVELATION_RANGE: UnderstandingEntry = {
  ...FIXTURE_REVELATION_SURAH,
  id: 'fixture-revelation-18-23-24',
  scope: { surah: 18, verses: { first: 23, last: 24 } },
};

/** A draft: written, referenced, not yet reviewed. Never shown. */
export const FIXTURE_DRAFT: UnderstandingEntry = {
  ...FIXTURE_REVELATION_SURAH,
  id: 'fixture-draft-revelation-2',
  scope: { surah: 2, verses: 'whole-surah' },
  reviewed: false,
  reviewer: null,
  reviewedOn: null,
};
