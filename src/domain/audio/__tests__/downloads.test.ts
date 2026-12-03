import {
  DOWNLOAD_DEFAULTS,
  DOWNLOAD_FREE_SPACE_RESERVE_BYTES,
  RECITATIONS_FOLDER,
  checkRoomFor,
  downloadPermission,
  filesToDeleteWithSurah,
  isPrivateRecordingPath,
  playbackSource,
  recordingPath,
  surahDownloadStatus,
  surahRecordings,
} from '..';

const PRIVATE_ROOT = 'file:///var/mobile/Containers/Data/Application/ABC/Documents/';

describe('rule 9 — downloads stay in the private storage, and can be erased', () => {
  it('puts a recording under recitations/<reciter>/ of the private folder', () => {
    expect(RECITATIONS_FOLDER).toBe('recitations');
    expect(recordingPath('mishary-alafasy', { surah: 18, verse: 10 })).toBe(
      'recitations/mishary-alafasy/018010.mp3',
    );
  });

  it('accepts only a path inside recitations/ of the private folder', () => {
    const inside = `${PRIVATE_ROOT}recitations/mishary-alafasy/018010.mp3`;
    expect(isPrivateRecordingPath(PRIVATE_ROOT, inside)).toBe(true);
    expect(isPrivateRecordingPath(PRIVATE_ROOT, `${PRIVATE_ROOT}garden-art/x.png`)).toBe(false);
    expect(
      isPrivateRecordingPath(PRIVATE_ROOT, `${PRIVATE_ROOT}recitations/../garden-art/x.png`),
    ).toBe(false);
    expect(isPrivateRecordingPath(PRIVATE_ROOT, 'file:///tmp/recitations/a/001001.mp3')).toBe(
      false,
    );
    expect(isPrivateRecordingPath('', `${PRIVATE_ROOT}recitations/a/001001.mp3`)).toBe(false);
  });

  it('needs the basmala and every verse of a surah, the basmala first', () => {
    expect(surahRecordings(113, 5)).toEqual([
      { surah: 1, verse: 1 },
      { surah: 113, verse: 1 },
      { surah: 113, verse: 2 },
      { surah: 113, verse: 3 },
      { surah: 113, verse: 4 },
      { surah: 113, verse: 5 },
    ]);
    expect(surahRecordings(1, 7)).toHaveLength(7);
    expect(surahRecordings(9, 129)[0]).toEqual({ surah: 9, verse: 1 });
  });

  it('says from the files present whether a surah is downloaded, partly, or not', () => {
    const needed = surahRecordings(112, 4);
    const all = new Set(['001001.mp3', '112001.mp3', '112002.mp3', '112003.mp3', '112004.mp3']);
    expect(surahDownloadStatus(needed, all, null)).toEqual({ state: 'downloaded' });
    expect(surahDownloadStatus(needed, new Set(['112001.mp3', '112002.mp3']), null)).toEqual({
      state: 'interrupted',
      filesDone: 2,
      filesTotal: 5,
    });
    expect(surahDownloadStatus(needed, new Set(), null)).toEqual({ state: 'absent' });
  });

  it('does not call a surah partly downloaded for the basmala another surah brought', () => {
    const needed = surahRecordings(112, 4);
    expect(surahDownloadStatus(needed, new Set(['001001.mp3']), null)).toEqual({
      state: 'absent',
    });
  });

  it('lets the task in progress speak over the files', () => {
    const needed = surahRecordings(112, 4);
    expect(surahDownloadStatus(needed, new Set(['001001.mp3']), 'queued')).toEqual({
      state: 'queued',
    });
    expect(surahDownloadStatus(needed, new Set(['001001.mp3']), 'running')).toEqual({
      state: 'downloading',
      filesDone: 1,
      filesTotal: 5,
    });
  });

  it('keeps the basmala while another downloaded surah needs it', () => {
    expect(filesToDeleteWithSurah(112, 4, [112, 113])).toEqual([
      '112001.mp3',
      '112002.mp3',
      '112003.mp3',
      '112004.mp3',
    ]);
    expect(filesToDeleteWithSurah(112, 4, [112])).toEqual([
      '001001.mp3',
      '112001.mp3',
      '112002.mp3',
      '112003.mp3',
      '112004.mp3',
    ]);
  });

  it('keeps 1:1 when Al-Fatiha goes but another surah still needs its basmala', () => {
    expect(filesToDeleteWithSurah(1, 7, [1, 2])).not.toContain('001001.mp3');
    expect(filesToDeleteWithSurah(1, 7, [1])).toContain('001001.mp3');
  });
});

describe('rule 10 — on Wi-Fi only by default, nothing offline', () => {
  it('is on Wi-Fi only by default', () => {
    expect(DOWNLOAD_DEFAULTS.wifiOnly).toBe(true);
  });

  it('downloads on Wi-Fi, waits for it on the mobile network, and never offline', () => {
    expect(downloadPermission({ wifiOnly: true, connection: 'wifi' })).toBe('allowed');
    expect(downloadPermission({ wifiOnly: true, connection: 'cellular' })).toBe('wait-for-wifi');
    expect(downloadPermission({ wifiOnly: false, connection: 'cellular' })).toBe('allowed');
    expect(downloadPermission({ wifiOnly: false, connection: 'none' })).toBe('offline');
    expect(downloadPermission({ wifiOnly: true, connection: 'unknown' })).toBe('wait-for-wifi');
  });
});

describe('rule 11 — the file if it is there, the stream if online, otherwise unavailable', () => {
  it('chooses the source of a recording', () => {
    expect(playbackSource({ isDownloaded: true, isOnline: false })).toBe('file');
    expect(playbackSource({ isDownloaded: true, isOnline: true })).toBe('file');
    expect(playbackSource({ isDownloaded: false, isOnline: true })).toBe('stream');
    expect(playbackSource({ isDownloaded: false, isOnline: false })).toBe('unavailable');
  });
});

describe('rule 12 — never fill the phone', () => {
  it('starts only if the reserve stays free, and says what is missing', () => {
    const reserve = DOWNLOAD_FREE_SPACE_RESERVE_BYTES;
    expect(checkRoomFor(10, reserve + 10)).toEqual({ enough: true, missingBytes: 0 });
    expect(checkRoomFor(10, reserve + 9)).toEqual({ enough: false, missingBytes: 1 });
    expect(checkRoomFor(0, 0)).toEqual({ enough: false, missingBytes: reserve });
  });

  it('refuses negative or non-whole sizes', () => {
    expect(() => checkRoomFor(-1, 10)).toThrow(RangeError);
    expect(() => checkRoomFor(1, 1.5)).toThrow(RangeError);
  });
});
