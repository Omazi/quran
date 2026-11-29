import { createQuranStructure } from '@/domain/quran';
import { entryProblems } from '@/domain/understanding';

import structureFile from '../../../../assets/data/structure.json';
import { UNDERSTANDING_ENTRIES } from '../entries';

const structure = createQuranStructure(structureFile);
const verseCountOf = (surah: number) => structure.surah(surah).verseCount;

describe('the shipped summaries (src/data/understanding/entries.ts)', () => {
  it('ship empty until the qualified person has reviewed the team’s summaries (D56)', () => {
    // When the first reviewed entries arrive, change this line in the same commit, with the
    // reviewer's name in its message: an entry never slips in unnoticed.
    expect(UNDERSTANDING_ENTRIES).toHaveLength(0);
  });

  it('have no problem each: right verses, references, review fields', () => {
    for (const entry of UNDERSTANDING_ENTRIES) {
      expect([entry.id, entryProblems(entry, verseCountOf)]).toEqual([entry.id, []]);
    }
  });

  it('have unique ids', () => {
    const ids = UNDERSTANDING_ENTRIES.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('carry no test fixture', () => {
    const text = JSON.stringify(UNDERSTANDING_ENTRIES);
    expect(text).not.toContain('[FIXTURE]');
  });
});
