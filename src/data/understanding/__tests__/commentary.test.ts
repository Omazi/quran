import { createQuranStructure } from '@/domain/quran';

import structureFile from '../../../../assets/data/structure.json';
import { BUNDLED_COMMENTARY } from '../bundled-commentary.generated';
import { readCommentaryFile } from '../commentary-files';
import { createCommentaryRepository, type BundledCommentary } from '../commentary-repository';
import { DOWNLOADED_EDITIONS } from '../downloaded-commentary';
import { CHOSEN_EDITIONS } from '../editions';

const structure = createQuranStructure(structureFile);

// [FIXTURE] A file of surah 103 (three verses) as the tool writes it: never shipped.
const fileOf = (verses: unknown, overrides: Record<string, unknown> = {}) => ({
  edition: 'rashid-fr',
  surah: 103,
  verses,
  ...overrides,
});
const THREE = [['[FIXTURE] un'], ['[FIXTURE] deux', '[FIXTURE] note'], []];

describe('readCommentaryFile: a surah of an edition, checked before use', () => {
  it('reads each verse exactly as stored, its notes, and no text where the line is empty', () => {
    expect(readCommentaryFile(fileOf(THREE), 'rashid-fr', 103, 3)).toEqual([
      { text: '[FIXTURE] un', footnotes: null },
      { text: '[FIXTURE] deux', footnotes: '[FIXTURE] note' },
      null,
    ]);
  });

  it('refuses a file of another edition or another surah', () => {
    expect(() => readCommentaryFile(fileOf(THREE), 'pickthall-en', 103, 3)).toThrow(/edition/);
    expect(() => readCommentaryFile(fileOf(THREE), 'rashid-fr', 104, 3)).toThrow(/surah/);
  });

  it('refuses a file that does not have one line per verse', () => {
    expect(() => readCommentaryFile(fileOf(THREE.slice(0, 2)), 'rashid-fr', 103, 3)).toThrow(
      /3 verses/,
    );
  });

  it('refuses a line that is not text', () => {
    expect(() => readCommentaryFile(fileOf([[1], [], []]), 'rashid-fr', 103, 3)).toThrow(/verse 1/);
    expect(() =>
      readCommentaryFile(fileOf([['a', 'b', 'c'], [], []]), 'rashid-fr', 103, 3),
    ).toThrow(/verse 1/);
    expect(() => readCommentaryFile('nope', 'rashid-fr', 103, 3)).toThrow(TypeError);
  });
});

describe('the commentary repository', () => {
  const loads: number[] = [];
  const bundled: BundledCommentary = {
    'rashid-fr': {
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
      ['rashid-fr', '[FIXTURE] 1.0'],
    ]);
  });

  it('loads a surah on demand, once, and reads a verse from it', async () => {
    loads.length = 0;
    await expect(repository.textOf('rashid-fr', { surah: 103, verse: 2 })).resolves.toEqual({
      text: '[FIXTURE] deux',
      footnotes: '[FIXTURE] note',
      introduction: null,
      sharedWith: null,
    });
    await expect(repository.textOf('rashid-fr', { surah: 103, verse: 3 })).resolves.toBeNull();
    expect(loads).toEqual([103]);
  });

  it('refuses an edition it does not hold and a verse that does not exist', async () => {
    await expect(repository.textOf('pickthall-en', { surah: 1, verse: 1 })).rejects.toThrow(
      /pickthall-en/,
    );
    await expect(repository.textOf('rashid-fr', { surah: 103, verse: 4 })).rejects.toThrow();
  });

  it('a broken file fails its load, and the next load tries again', async () => {
    await expect(repository.textOf('rashid-fr', { surah: 1, verse: 1 })).rejects.toThrow();
    loads.length = 0;
    await expect(repository.textOf('rashid-fr', { surah: 1, verse: 1 })).rejects.toThrow();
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
        bundled: { 'rashid-fr': { version: null, surahs: [] } },
      }),
    ).toThrow(/114/);
  });
});

describe('what the app ships (D99)', () => {
  it('the three editions the owner chose on 3 December 2026, each with its source', () => {
    expect(CHOSEN_EDITIONS.map((edition) => [edition.id, edition.role, edition.language])).toEqual([
      ['rashid-fr', 'meaning', 'fr'],
      ['pickthall-en', 'meaning', 'en'],
      ['ibn-kathir-ar', 'tafsir', 'ar'],
    ]);
    for (const edition of CHOSEN_EDITIONS) {
      expect(edition.credit.author).not.toBe('');
      expect(edition.credit.source).not.toBe('');
      expect(edition.credit.termsUrl).toMatch(/^https:\/\//);
    }
  });

  it('Rashid Maach, version 1.0.3 of QuranEnc, is inside the app; nothing else is', () => {
    expect(Object.keys(BUNDLED_COMMENTARY)).toEqual(['rashid-fr']);
    expect(BUNDLED_COMMENTARY['rashid-fr']?.version).toBe('1.0.3');
    const rashid = CHOSEN_EDITIONS.find((edition) => edition.id === 'rashid-fr');
    expect(rashid?.credit.author).toBe('Rachid Maach');
    expect(rashid?.credit.source).toBe('QuranEnc.com');
  });

  it('reads the 114 surahs of Rashid Maach, its notes kept with their verse', async () => {
    const repository = createCommentaryRepository({
      structure,
      editions: CHOSEN_EDITIONS,
      bundled: BUNDLED_COMMENTARY,
    });
    let verses = 0;
    let withNotes = 0;
    for (let surah = 1; surah <= 114; surah += 1) {
      for (let verse = 1; verse <= structure.surah(surah).verseCount; verse += 1) {
        const text = await repository.textOf('rashid-fr', { surah, verse });
        if (text !== null) verses += 1;
        if ((text?.footnotes ?? null) !== null) withNotes += 1;
      }
    }
    expect(verses).toBe(6236);
    expect(withNotes).toBe(1330);
    const opening = await repository.textOf('rashid-fr', { surah: 1, verse: 1 });
    expect(opening?.text).toBe(
      'Au nom d’Allah, le Tout Miséricordieux, le Très Miséricordieux[1].',
    );
    expect(opening?.footnotes).toMatch(/^\[1\] Nombreux sont les exégètes/);
  });

  it('downloads Ibn Kathir: its 114 published digests, from the GitHub Release', () => {
    const [ibnKathir] = DOWNLOADED_EDITIONS;
    expect(DOWNLOADED_EDITIONS.map((edition) => edition.id)).toEqual(['ibn-kathir-ar']);
    expect(ibnKathir?.sha256).toHaveLength(114);
    for (const digest of ibnKathir?.sha256 ?? []) expect(digest).toMatch(/^[0-9a-f]{64}$/);
    expect(ibnKathir?.urlOf(1)).toBe(
      'https://github.com/Omazi/quran/releases/download/data-ibn-kathir-ar-v2/001.json',
    );
    expect(ibnKathir?.urlOf(114)).toMatch(/\/114\.json$/);
  });
});
