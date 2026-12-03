import { DOWNLOAD_FREE_SPACE_RESERVE_BYTES, reciterById } from '@/domain/audio';

import { createRecitationDownloads, type RecitationFilesPort } from '../recitation-downloads';

const ROOT = 'file:///private/app/Documents/';
const PLENTY = DOWNLOAD_FREE_SPACE_RESERVE_BYTES * 10;

/** The private storage in memory: relative paths of complete files, and the addresses fetched. */
function fakeFiles(options: { failOn?: string; root?: string } = {}) {
  const files = new Set<string>();
  const fetched: string[] = [];
  let available = PLENTY;
  const port: RecitationFilesPort = {
    privateRoot: options.root ?? ROOT,
    exists: (path) => files.has(path),
    async download(url, path) {
      if (url === options.failOn) throw new Error('network down');
      fetched.push(url);
      files.add(path);
    },
    remove(path) {
      for (const file of [...files]) {
        if (file === path || file.startsWith(`${path}/`)) files.delete(file);
      }
    },
    listNames(folder) {
      return [...files]
        .filter((file) => file.startsWith(`${folder}/`))
        .map((file) => file.slice(folder.length + 1))
        .filter((name) => !name.includes('/'));
    },
    availableBytes: () => available,
    uriOf: (path) => `${options.root ?? ROOT}${path}`,
  };
  return { port, files, fetched, setAvailable: (bytes: number) => (available = bytes) };
}

const alafasy = reciterById('mishary-alafasy');
const wifi = { wifiOnly: true, connection: 'wifi' } as const;

describe('rule 9 — downloads go to the private storage, from everyayah.com, and can be erased', () => {
  it('downloads the basmala and each verse of a surah into recitations/<reciter>/', async () => {
    const { port, files, fetched } = fakeFiles();
    const progress: string[] = [];
    const result = await createRecitationDownloads(port).downloadSurah({
      reciter: alafasy,
      surah: 112,
      verseCount: 4,
      ...wifi,
      onProgress: (done, total) => progress.push(`${done}/${total}`),
    });
    expect(result).toEqual({ kind: 'done' });
    expect(fetched).toEqual([
      'https://everyayah.com/data/Alafasy_128kbps/001001.mp3',
      'https://everyayah.com/data/Alafasy_128kbps/112001.mp3',
      'https://everyayah.com/data/Alafasy_128kbps/112002.mp3',
      'https://everyayah.com/data/Alafasy_128kbps/112003.mp3',
      'https://everyayah.com/data/Alafasy_128kbps/112004.mp3',
    ]);
    expect([...files].every((path) => path.startsWith('recitations/mishary-alafasy/'))).toBe(true);
    expect(progress).toEqual(['0/5', '1/5', '2/5', '3/5', '4/5', '5/5']);
  });

  it('resumes where it stopped: files already complete are not fetched again', async () => {
    const { port, files, fetched } = fakeFiles();
    files.add('recitations/mishary-alafasy/001001.mp3');
    files.add('recitations/mishary-alafasy/112001.mp3');
    await createRecitationDownloads(port).downloadSurah({
      reciter: alafasy,
      surah: 112,
      verseCount: 4,
      ...wifi,
    });
    expect(fetched).toHaveLength(3);
  });

  it('stops between two files when cancelled, keeping the complete ones', async () => {
    const { port, files } = fakeFiles();
    const controller = new AbortController();
    const result = await createRecitationDownloads(port).downloadSurah({
      reciter: alafasy,
      surah: 112,
      verseCount: 4,
      ...wifi,
      signal: controller.signal,
      onProgress: (done) => {
        if (done === 2) controller.abort();
      },
    });
    expect(result).toEqual({ kind: 'cancelled' });
    expect(files.size).toBe(2);
  });

  it('says a failure and keeps what was complete', async () => {
    const { port, files } = fakeFiles({
      failOn: 'https://everyayah.com/data/Alafasy_128kbps/112003.mp3',
    });
    const result = await createRecitationDownloads(port).downloadSurah({
      reciter: alafasy,
      surah: 112,
      verseCount: 4,
      ...wifi,
    });
    expect(result).toEqual({ kind: 'failed', message: 'network down' });
    expect(files.size).toBe(3);
  });

  it('refuses to write when the private storage is not known', async () => {
    const { port } = fakeFiles({ root: '' });
    await expect(
      createRecitationDownloads(port).downloadSurah({
        reciter: alafasy,
        surah: 112,
        verseCount: 4,
        ...wifi,
      }),
    ).rejects.toThrow(/private storage/);
  });

  it('refuses a reciter still to confirm', async () => {
    const { port } = fakeFiles();
    await expect(
      createRecitationDownloads(port).downloadSurah({
        reciter: { ...reciterById('saad-al-ghamdi'), everyAyahFolder: null },
        surah: 112,
        verseCount: 4,
        ...wifi,
      }),
    ).rejects.toThrow(RangeError);
  });

  it('reads the state of a surah from the files', async () => {
    const { port } = fakeFiles();
    const downloads = createRecitationDownloads(port);
    expect(downloads.status('mishary-alafasy', 112, 4, null)).toEqual({ state: 'absent' });
    await downloads.downloadSurah({ reciter: alafasy, surah: 112, verseCount: 4, ...wifi });
    expect(downloads.status('mishary-alafasy', 112, 4, null)).toEqual({ state: 'downloaded' });
    expect(downloads.localUri('mishary-alafasy', { surah: 112, verse: 2 })).toBe(
      `${ROOT}recitations/mishary-alafasy/112002.mp3`,
    );
    expect(downloads.localUri('mishary-alafasy', { surah: 113, verse: 2 })).toBeNull();
  });

  it('erases a surah but keeps the basmala another downloaded surah needs', async () => {
    const { port, files } = fakeFiles();
    const downloads = createRecitationDownloads(port);
    await downloads.downloadSurah({ reciter: alafasy, surah: 112, verseCount: 4, ...wifi });
    await downloads.downloadSurah({ reciter: alafasy, surah: 113, verseCount: 5, ...wifi });
    downloads.deleteSurah('mishary-alafasy', 112, 4, [112, 113]);
    expect([...files].sort()).toEqual([
      'recitations/mishary-alafasy/001001.mp3',
      'recitations/mishary-alafasy/113001.mp3',
      'recitations/mishary-alafasy/113002.mp3',
      'recitations/mishary-alafasy/113003.mp3',
      'recitations/mishary-alafasy/113004.mp3',
      'recitations/mishary-alafasy/113005.mp3',
    ]);
  });

  it('erases a reciter, or everything', async () => {
    const { port, files } = fakeFiles();
    const downloads = createRecitationDownloads(port);
    await downloads.downloadSurah({ reciter: alafasy, surah: 112, verseCount: 4, ...wifi });
    const husary = reciterById('mahmoud-khalil-al-husary');
    await downloads.downloadSurah({ reciter: husary, surah: 112, verseCount: 4, ...wifi });
    downloads.deleteReciter('mishary-alafasy');
    expect(
      [...files].every((path) => path.startsWith('recitations/mahmoud-khalil-al-husary/')),
    ).toBe(true);
    downloads.deleteAll();
    expect(files.size).toBe(0);
  });
});

describe('rule 10 — Wi-Fi only by default, nothing offline', () => {
  it('waits for the Wi-Fi on the mobile network, and does nothing offline', async () => {
    const { port, fetched } = fakeFiles();
    const downloads = createRecitationDownloads(port);
    const surah = { reciter: alafasy, surah: 112, verseCount: 4 };
    expect(
      await downloads.downloadSurah({ ...surah, wifiOnly: true, connection: 'cellular' }),
    ).toEqual({ kind: 'wait-for-wifi' });
    expect(
      await downloads.downloadSurah({ ...surah, wifiOnly: false, connection: 'none' }),
    ).toEqual({ kind: 'offline' });
    expect(fetched).toHaveLength(0);
  });
});

describe('rule 12 — never fill the phone', () => {
  it('does not start when the reserve would not stay free, and says what is missing', async () => {
    const { port, fetched, setAvailable } = fakeFiles();
    setAvailable(DOWNLOAD_FREE_SPACE_RESERVE_BYTES + 1000);
    const result = await createRecitationDownloads(port).downloadSurah({
      reciter: alafasy,
      surah: 112,
      verseCount: 4,
      ...wifi,
      estimatedBytes: 1500,
    });
    expect(result).toEqual({ kind: 'no-room', missingBytes: 500 });
    expect(fetched).toHaveLength(0);
  });
});
