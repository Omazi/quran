import {
  EVERYAYAH_BASE_URL,
  RETAINED_RECITERS,
  isReciterReady,
  readyReciters,
  recitationCredit,
  recordingFileName,
  recordingUrl,
  reciterById,
  type Reciter,
} from '..';

const alafasy = reciterById('mishary-alafasy');

describe('rule 1 — only the Quran recited in Arabic, in the reading of Hafs', () => {
  it('holds only Arabic recitations of Hafs', () => {
    for (const reciter of RETAINED_RECITERS) {
      expect(reciter.language).toBe('ar');
      expect(reciter.riwaya).toBe('hafs');
    }
  });
});

describe('rule 2 — the nine retained reciters, ready only when their folder is known', () => {
  it('keeps the nine reciters in the order of the owner', () => {
    expect(RETAINED_RECITERS.map(({ name }) => name.latin)).toEqual([
      'Maher Al-Muaiqly',
      'Abdul Rahman Al-Sudais',
      'Saud Al-Shuraim',
      'Mishary Rashid Alafasy',
      'Mahmoud Khalil Al-Husary',
      'Mohamed Siddiq Al-Minshawi',
      'Abdul Basit Abdul Samad',
      'Saad Al-Ghamdi',
      'Yasser Al-Dosari',
    ]);
  });

  it('gives every reciter a unique id and an Arabic name', () => {
    const ids = RETAINED_RECITERS.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const { name } of RETAINED_RECITERS) expect(name.arabic).toMatch(/^[؀-ۿ ]+$/);
  });

  it('proposes only the reciters whose EveryAyah folder is known', () => {
    expect(readyReciters().map(({ id }) => id)).toEqual([
      'abdurrahman-as-sudais',
      'saud-ash-shuraim',
      'mishary-alafasy',
      'mahmoud-khalil-al-husary',
      'muhammad-siddiq-al-minshawi',
      'abdul-basit-abdus-samad',
    ]);
  });

  it('marks Maher Al-Muaiqly, Al-Ghamdi and Al-Dosari as to confirm', () => {
    for (const id of ['maher-al-muaiqly', 'saad-al-ghamdi', 'yasser-ad-dosari'] as const) {
      const reciter = reciterById(id);
      expect(reciter.everyAyahFolder).toBeNull();
      expect(isReciterReady(reciter)).toBe(false);
    }
  });

  it('gives word timings to every ready reciter', () => {
    for (const reciter of readyReciters()) expect(reciter.wordTimings).toBe('quran-align');
  });

  it('refuses an unknown id', () => {
    expect(() => reciterById('somebody' as never)).toThrow(RangeError);
  });
});

describe('rule 3 — the address of a recording is on everyayah.com only', () => {
  it('names a file by its surah and verse on three digits', () => {
    expect(recordingFileName({ surah: 1, verse: 1 })).toBe('001001.mp3');
    expect(recordingFileName({ surah: 2, verse: 286 })).toBe('002286.mp3');
    expect(recordingFileName({ surah: 114, verse: 6 })).toBe('114006.mp3');
  });

  it('builds the address from the folder of the reciter', () => {
    expect(EVERYAYAH_BASE_URL).toBe('https://everyayah.com/data');
    expect(recordingUrl(alafasy, { surah: 18, verse: 10 })).toBe(
      'https://everyayah.com/data/Alafasy_128kbps/018010.mp3',
    );
  });

  it('refuses a reciter to confirm, a verse 0 and a surah out of the Quran', () => {
    expect(() => recordingUrl(reciterById('saad-al-ghamdi'), { surah: 1, verse: 1 })).toThrow(
      RangeError,
    );
    expect(() => recordingFileName({ surah: 1, verse: 0 })).toThrow(RangeError);
    expect(() => recordingFileName({ surah: 115, verse: 1 })).toThrow(RangeError);
  });
});

describe('rule 13 — the mandatory credit: EveryAyah and the reciter', () => {
  it('names EveryAyah and the reciter in both scripts', () => {
    const credit = recitationCredit(alafasy);
    expect(credit.audioSource).toEqual({ name: 'EveryAyah', url: 'https://everyayah.com' });
    expect(credit.reciter).toEqual({
      latin: 'Mishary Rashid Alafasy',
      arabic: 'مشاري راشد العفاسي',
    });
  });

  it('adds the CC BY attribution of quran-align for a reciter followed word by word', () => {
    expect(recitationCredit(alafasy).wordTimings).toEqual({
      work: 'quran-align',
      author: 'Collin Fair',
      url: 'https://github.com/cpfair/quran-align',
      licence: 'CC BY 4.0',
      licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
      changes: 'Converted to one compact file per reciter and surah; runs out of order left out.',
    });
  });

  it('has no timings credit for a reciter without word timings', () => {
    const withoutTimings: Reciter = { ...alafasy, wordTimings: null };
    expect(recitationCredit(withoutTimings).wordTimings).toBeNull();
  });
});
