/**
 * Ibn Kathir downloaded a surah at a time (D99, « Données du 3 décembre »): checked against its
 * SHA-256, kept for reading offline, its introduction set apart from 1:1, its grouped verses named.
 * The "server" and the "phone" are memories; every text is a [FIXTURE], except the one real file
 * of surah 103 read below to check the digest the app carries.
 */
import { createQuranStructure } from '@/domain/quran';

import structureFile from '../../../../assets/data/structure.json';
import rashid103 from '../../../../assets/understanding/rashid-fr/103.json';
import { createCommentaryRepository } from '../commentary-repository';
import {
  CommentaryUnavailableError,
  DOWNLOADED_EDITIONS,
  downloadedSurahs,
  IBN_KATHIR_RELEASE_URL,
  storedPathOf,
  type CommentaryFilesPort,
  type DownloadedEdition,
} from '../downloaded-commentary';
import { CHOSEN_EDITIONS } from '../editions';
import { IBN_KATHIR_RELEASE_SHA256 } from '../ibn-kathir-release';
import { sha256Hex } from '../sha256';

// The repository has no Node types: the two functions the test needs, typed here.
const { readFileSync } = jest.requireActual<{
  readFileSync: (path: string, encoding: 'utf8') => string;
}>('node:fs');
const { resolve } = jest.requireActual<{ resolve: (...segments: string[]) => string }>('node:path');

const structure = createQuranStructure(structureFile);
const encode = (text: string) => new TextEncoder().encode(text);
const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

describe('sha256Hex', () => {
  it('gives the digests of FIPS 180-4', () => {
    expect(sha256Hex(encode(''))).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
    expect(sha256Hex(encode('abc'))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(sha256Hex(encode('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq'))).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    );
  });

  it('a padding that needs a second block (56 to 63 bytes) and multi-byte letters', () => {
    expect(sha256Hex(encode('a'.repeat(56)))).toBe(
      'b35439a4ac6f0948b6d6f9e3c6af0f5f590ce20f1bde7090ef7970686ec6738a',
    );
    expect(sha256Hex(encode('تفسير'))).toBe(
      '57632563209c6827e5a40b314a3eb79c8981f866e4c36bf38473071c479c8218',
    );
  });
});

/** A phone in memory, and a server that serves `published` (or fails). */
function memory(published: Record<string, string>) {
  const stored = new Map<string, Uint8Array>();
  const calls: string[] = [];
  let isOnline = true;
  const files: CommentaryFilesPort = {
    exists: (where) => stored.has(where),
    readText: async (where) => {
      const bytes = stored.get(where);
      if (bytes === undefined) throw new Error(`no file ${where}`);
      return decode(bytes);
    },
    download: async (url, where) => {
      calls.push(url);
      if (!isOnline) throw new Error('[FIXTURE] The Internet connection appears to be offline.');
      const body = published[url];
      if (body === undefined) throw new Error('[FIXTURE] 404');
      stored.set(where, encode(body));
    },
    bytes: async (where) => stored.get(where) ?? new Uint8Array(),
    move: async (from, to) => {
      const bytes = stored.get(from);
      if (bytes === undefined) throw new Error(`no file ${from}`);
      stored.delete(from);
      stored.set(to, bytes);
    },
    remove: (where) => {
      stored.delete(where);
    },
  };
  return {
    files,
    stored,
    calls,
    goOffline: () => {
      isOnline = false;
    },
    goOnline: () => {
      isOnline = true;
    },
  };
}

const URL_OF = (surah: number) => `https://example.test/${String(surah).padStart(3, '0')}.json`;

/** A file of the release's shape for surah 103 (three verses). */
function surah103(verses: string[][]) {
  return JSON.stringify({ edition: 'ibn-kathir-ar', surah: 103, verses });
}

function editionServing(body: string, surah = 103): DownloadedEdition {
  const digests = Array.from({ length: 114 }, () => '0'.repeat(64));
  digests[surah - 1] = sha256Hex(encode(body));
  return { id: 'ibn-kathir-ar', version: null, urlOf: URL_OF, sha256: digests };
}

describe('downloadedSurahs: a surah downloaded at its first opening, then kept', () => {
  const BODY = surah103([['[FIXTURE] أ'], ['[FIXTURE] ب'], ['[FIXTURE] ج']]);

  it('downloads, checks, keeps it in the private storage, and reads it offline afterwards', async () => {
    const phone = memory({ [URL_OF(103)]: BODY });
    const surahs = downloadedSurahs(editionServing(BODY), phone.files);
    expect(surahs.isStored(103)).toBe(false);
    await expect(surahs.load(103)).resolves.toEqual(JSON.parse(BODY));
    expect([...phone.stored.keys()]).toEqual(['commentary/ibn-kathir-ar/103.json']);
    expect(surahs.isStored(103)).toBe(true);
    phone.goOffline();
    await expect(surahs.load(103)).resolves.toEqual(JSON.parse(BODY));
    expect(phone.calls).toEqual([URL_OF(103)]);
  });

  it('offline at the first opening: an "offline" failure, nothing kept, and it tries again later', async () => {
    const phone = memory({ [URL_OF(103)]: BODY });
    const surahs = downloadedSurahs(editionServing(BODY), phone.files);
    phone.goOffline();
    const failure = surahs.load(103);
    await expect(failure).rejects.toBeInstanceOf(CommentaryUnavailableError);
    await expect(failure).rejects.toMatchObject({ reason: 'offline' });
    expect(phone.stored.size).toBe(0);
    phone.goOnline();
    await expect(surahs.load(103)).resolves.toEqual(JSON.parse(BODY));
  });

  it('throws away a file that is not the published one (its SHA-256 differs)', async () => {
    const phone = memory({ [URL_OF(103)]: `${BODY} ` });
    const surahs = downloadedSurahs(editionServing(BODY), phone.files);
    await expect(surahs.load(103)).rejects.toMatchObject({ reason: 'corrupted' });
    expect(phone.stored.size).toBe(0);
  });

  it('forgets a kept file that no longer reads, so the next opening downloads it again', async () => {
    const phone = memory({ [URL_OF(103)]: BODY });
    phone.stored.set(storedPathOf('ibn-kathir-ar', 103), encode('{ broken'));
    const surahs = downloadedSurahs(editionServing(BODY), phone.files);
    await expect(surahs.load(103)).rejects.toMatchObject({ reason: 'corrupted' });
    await expect(surahs.load(103)).resolves.toEqual(JSON.parse(BODY));
  });

  it("downloads from the Release without the editor's notes, data v2 (D135)", () => {
    expect(IBN_KATHIR_RELEASE_URL).toBe(
      'https://github.com/Omazi/quran/releases/download/data-ibn-kathir-ar-v2',
    );
    expect(DOWNLOADED_EDITIONS[0]?.urlOf(3)).toBe(`${IBN_KATHIR_RELEASE_URL}/003.json`);
  });

  it('carries the digests of the 114 files of data v2, as the Release publishes them', () => {
    // The Release's own SHA256SUMS, kept beside the tool that wrote the files
    // (tools/understanding-data/without_notes.py); the workflow that published the Release
    // checked the same list against the files it wrote (8 December 2026).
    const published = readFileSync(
      resolve('tools/understanding-data/ibn-kathir-ar-v2.SHA256SUMS'),
      'utf8',
    )
      .trim()
      .split('\n')
      .map((line) => line.split(/\s+/));
    expect(published.map(([, name]) => name)).toEqual(
      Array.from({ length: 114 }, (_, index) => `${String(index + 1).padStart(3, '0')}.json`),
    );
    expect(IBN_KATHIR_RELEASE_SHA256).toEqual(published.map(([digest]) => digest));
  });
});

describe('the repository with Ibn Kathir downloaded', () => {
  function repositoryWith(body: string, surah: number) {
    const phone = memory({ [URL_OF(surah)]: body });
    const repository = createCommentaryRepository({
      structure,
      editions: CHOSEN_EDITIONS,
      bundled: {},
      downloaded: {
        'ibn-kathir-ar': {
          version: null,
          surahs: downloadedSurahs(editionServing(body, surah), phone.files),
        },
      },
    });
    return { phone, repository };
  }

  it('offers Ibn Kathir as downloaded, and says when a verse must be downloaded first', async () => {
    const body = surah103([['[FIXTURE] أ'], ['[FIXTURE] ب'], ['[FIXTURE] ج']]);
    const { repository } = repositoryWith(body, 103);
    expect(repository.editions.map((edition) => [edition.id, edition.delivery])).toEqual([
      ['ibn-kathir-ar', 'download'],
    ]);
    const verse = { surah: 103, verse: 2 };
    expect(repository.needsDownload('ibn-kathir-ar', verse)).toBe(true);
    await expect(repository.textOf('ibn-kathir-ar', verse)).resolves.toMatchObject({
      text: '[FIXTURE] ب',
      sharedWith: null,
    });
    expect(repository.needsDownload('ibn-kathir-ar', verse)).toBe(false);
  });

  it('names the verses Ibn Kathir explains together (the same text repeated)', async () => {
    const body = surah103([['[FIXTURE] أ'], ['[FIXTURE] معًا'], ['[FIXTURE] معًا']]);
    const { repository } = repositoryWith(body, 103);
    await expect(
      repository.textOf('ibn-kathir-ar', { surah: 103, verse: 1 }),
    ).resolves.toMatchObject({ sharedWith: null });
    await expect(
      repository.textOf('ibn-kathir-ar', { surah: 103, verse: 3 }),
    ).resolves.toMatchObject({ text: '[FIXTURE] معًا', sharedWith: { first: 2, last: 3 } });
  });

  it('sets the introduction of the book apart from the commentary of 1:1', async () => {
    const verses = Array.from({ length: 7 }, (_, index) => [`[FIXTURE] ${index + 1}`]);
    verses[0] = ['مقدمة مفيدة [FIXTURE] تمهيد\r\n***\r\nبسم الله [FIXTURE]'];
    const body = JSON.stringify({ edition: 'ibn-kathir-ar', surah: 1, verses });
    const { repository } = repositoryWith(body, 1);
    await expect(repository.textOf('ibn-kathir-ar', { surah: 1, verse: 1 })).resolves.toEqual({
      text: 'بسم الله [FIXTURE]',
      footnotes: null,
      introduction: 'مقدمة مفيدة [FIXTURE] تمهيد',
      sharedWith: null,
    });
  });

  it("never gives the editor's notes, whatever reads the text (D130: taken out on reading)", async () => {
    // The opening of 1:1 and of 103:1 in the files of data-ibn-kathir-ar-v1 (notes shortened).
    const verses = Array.from({ length: 7 }, (_, index) => [`[FIXTURE] ${index + 1}`]);
    verses[0] = [
      'مقدمة مفيدة تذكر في أول التفسير قبل الفاتحة ¬هذا العنوان بكامله من (ن).¥\r\nقال أبو بكر بن الأنباري\r\n***\r\nبسم الله الرحمن الرحيم ¬من (ن).¥\r\nافتتح بها الصحابة',
    ];
    const opening = repositoryWith(
      JSON.stringify({ edition: 'ibn-kathir-ar', surah: 1, verses }),
      1,
    );
    await expect(
      opening.repository.textOf('ibn-kathir-ar', { surah: 1, verse: 1 }),
    ).resolves.toEqual({
      text: 'بسم الله الرحمن الرحيم\r\nافتتح بها الصحابة',
      footnotes: null,
      introduction: 'مقدمة مفيدة تذكر في أول التفسير قبل الفاتحة\r\nقال أبو بكر بن الأنباري',
      sharedWith: null,
    });
    const asr = repositoryWith(
      surah103([['مسيلمة الكذاب [لعنه الله] ¬زيادة من (حم).¥، [وذلك'], ['ب ¬ج¥'], ['ب']]),
      103,
    );
    await expect(
      asr.repository.textOf('ibn-kathir-ar', { surah: 103, verse: 1 }),
    ).resolves.toMatchObject({ text: 'مسيلمة الكذاب [لعنه الله]، [وذلك', sharedWith: null });
    // Two verses whose texts differ only by a note are the same text once it is out: one group.
    await expect(
      asr.repository.textOf('ibn-kathir-ar', { surah: 103, verse: 2 }),
    ).resolves.toMatchObject({ text: 'ب', sharedWith: { first: 2, last: 3 } });
  });

  it('a download that fails is an unavailable surah, and the next opening tries again', async () => {
    const body = surah103([['[FIXTURE] أ'], ['[FIXTURE] ب'], ['[FIXTURE] ج']]);
    const { phone, repository } = repositoryWith(body, 103);
    phone.goOffline();
    await expect(
      repository.textOf('ibn-kathir-ar', { surah: 103, verse: 1 }),
    ).rejects.toMatchObject({ reason: 'offline' });
    phone.goOnline();
    await expect(
      repository.textOf('ibn-kathir-ar', { surah: 103, verse: 1 }),
    ).resolves.toMatchObject({ text: '[FIXTURE] أ' });
  });
});

describe('the real files the owner fetched (3 December 2026)', () => {
  it('the bundled file of Rashid Maach for surah 103 is the one in assets', () => {
    expect(rashid103).toMatchObject({ edition: 'rashid-fr', surah: 103 });
  });
});
