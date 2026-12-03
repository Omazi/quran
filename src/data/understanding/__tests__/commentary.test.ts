import { createQuranStructure } from '@/domain/quran';

import structureFile from '../../../../assets/data/structure.json';
import { BUNDLED_COMMENTARY } from '../bundled-commentary.generated';
import { readCommentaryFile } from '../commentary-files';
import { createCommentaryRepository, type BundledCommentary } from '../commentary-repository';
import { CHOSEN_EDITIONS } from '../editions';

const structure = createQuranStructure(structureFile);

// [FIXTURE] A file of surah 103 (three verses) as the tool writes it: never shipped.
const fileOf = (verses: unknown, overrides: Record<string, unknown> = {}) => ({
  edition: 'hamidullah-fr',
  surah: 103,
  verses,
  ...overrides,
});
const THREE = [['[FIXTURE] un'], ['[FIXTURE] deux', '[FIXTURE] note'], []];

describe('readCommentaryFile: a surah of an edition, checked before use', () => {
  it('reads each verse exactly as stored, its notes, and no text where the line is empty', () => {
    expect(readCommentaryFile(fileOf(THREE), 'hamidullah-fr', 103, 3)).toEqual([
      { text: '[FIXTURE] un', footnotes: null },
      { text: '[FIXTURE] deux', footnotes: '[FIXTURE] note' },
      null,
    ]);
  });

  it('refuses a file of another edition or another surah', () => {
    expect(() => readCommentaryFile(fileOf(THREE), 'pickthall-en', 103, 3)).toThrow(/edition/);
    expect(() => readCommentaryFile(fileOf(THREE), 'hamidullah-fr', 104, 3)).toThrow(/surah/);
  });

  it('refuses a file that does not have one line per verse', () => {
    expect(() => readCommentaryFile(fileOf(THREE.slice(0, 2)), 'hamidullah-fr', 103, 3)).toThrow(
      /3 verses/,
    );
  });

  it('refuses a line that is not text', () => {
    expect(() => readCommentaryFile(fileOf([[1], [], []]), 'hamidullah-fr', 103, 3)).toThrow(
      /verse 1/,
    );
    expect(() =>
      readCommentaryFile(fileOf([['a', 'b', 'c'], [], []]), 'hamidullah-fr', 103, 3),
    ).toThrow(/verse 1/);
    expect(() => readCommentaryFile('nope', 'hamidullah-fr', 103, 3)).toThrow(TypeError);
  });
});

describe('the commentary repository', () => {
  const loads: number[] = [];
  const bundled: BundledCommentary = {
    'hamidullah-fr': {
      version: '[FIXTURE] 1.0',
      surahs: Array.from({ length: 114 }, (_, index) => () => {
        loads.push(index + 1);
        return index + 1 === 103 ? fileOf(THREE) : null;
      }),
    },
  };
  const repository = createCommentaryRepository({ structure, editions: CHOSEN_EDITIONS, bundled });

  it('offers only the chosen editions whose files are bundled, with their version', () => {
    expect(repository.editions.map((edition) => [edition.id, edition.version])).toEqual([
      ['hamidullah-fr', '[FIXTURE] 1.0'],
    ]);
  });

  it('loads a surah on demand, once, and reads a verse from it', async () => {
    loads.length = 0;
    await expect(repository.textOf('hamidullah-fr', { surah: 103, verse: 2 })).resolves.toEqual({
      text: '[FIXTURE] deux',
      footnotes: '[FIXTURE] note',
    });
    await expect(repository.textOf('hamidullah-fr', { surah: 103, verse: 3 })).resolves.toBeNull();
    expect(loads).toEqual([103]);
  });

  it('refuses an edition it does not hold and a verse that does not exist', async () => {
    await expect(repository.textOf('pickthall-en', { surah: 1, verse: 1 })).rejects.toThrow(
      /pickthall-en/,
    );
    await expect(repository.textOf('hamidullah-fr', { surah: 103, verse: 4 })).rejects.toThrow();
  });

  it('a broken file fails its load, and the next load tries again', async () => {
    await expect(repository.textOf('hamidullah-fr', { surah: 1, verse: 1 })).rejects.toThrow();
    loads.length = 0;
    await expect(repository.textOf('hamidullah-fr', { surah: 1, verse: 1 })).rejects.toThrow();
    expect(loads).toEqual([1]);
  });

  it('refuses bundled files for an edition nobody chose, or not 114 surahs', () => {
    expect(() =>
      createCommentaryRepository({
        structure,
        editions: CHOSEN_EDITIONS,
        bundled: { unknown: { version: null, surahs: [] } },
      }),
    ).toThrow(/unknown/);
    expect(() =>
      createCommentaryRepository({
        structure,
        editions: CHOSEN_EDITIONS,
        bundled: { 'hamidullah-fr': { version: null, surahs: [] } },
      }),
    ).toThrow(/114/);
  });
});

describe('what the app ships (D99)', () => {
  it('the three editions the owner chose on 3 December 2026, each with its source', () => {
    expect(CHOSEN_EDITIONS.map((edition) => [edition.id, edition.role, edition.language])).toEqual([
      ['hamidullah-fr', 'meaning', 'fr'],
      ['pickthall-en', 'meaning', 'en'],
      ['ibn-kathir-ar', 'tafsir', 'ar'],
    ]);
    for (const edition of CHOSEN_EDITIONS) {
      expect(edition.credit.author).not.toBe('');
      expect(edition.credit.source).not.toBe('');
      expect(edition.credit.termsUrl).toMatch(/^https:\/\//);
    }
  });

  it('no text yet: the sources refused this machine; the files come from the owner', () => {
    // When the first files are generated, change this line in the same commit (D99).
    expect(Object.keys(BUNDLED_COMMENTARY)).toEqual([]);
  });
});
