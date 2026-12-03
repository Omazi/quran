import { downloadRow } from '../download-row';

const online = { isOffline: false, waiting: null } as const;
const offline = { isOffline: true, waiting: 'offline' } as const;

describe('the row of a surah in the downloads', () => {
  it('says a downloaded surah is there, in words and with a check, and offers to erase it', () => {
    expect(downloadRow({ state: 'downloaded' }, online)).toMatchObject({
      line: { key: 'downloads.downloaded' },
      tone: 'ok',
      action: 'delete',
    });
  });

  it('says how much of a surah is downloaded and lets it be paused', () => {
    expect(
      downloadRow({ state: 'downloading', filesDone: 38, filesTotal: 61 }, online),
    ).toMatchObject({
      line: { key: 'downloads.progress', percent: 62 },
      action: 'pause',
      progress: 38 / 61,
    });
  });

  it('says what a surah in line waits for', () => {
    expect(downloadRow({ state: 'queued' }, online).line?.key).toBe('downloads.waiting');
    expect(downloadRow({ state: 'queued' }, { isOffline: false, waiting: 'wifi' }).line?.key).toBe(
      'downloads.waitingWifi',
    );
    expect(downloadRow({ state: 'queued' }, offline).line?.key).toBe('downloads.waitingNetwork');
    expect(downloadRow({ state: 'queued' }, online).action).toBe('cancel');
  });

  it('offers to resume a cut download; offline, says it waits for the connection', () => {
    const cut = { state: 'interrupted', filesDone: 10, filesTotal: 20 } as const;
    expect(downloadRow(cut, online)).toMatchObject({ action: 'resume', isActionEnabled: true });
    expect(downloadRow(cut, offline)).toMatchObject({
      line: { key: 'downloads.paused' },
      tone: 'hold',
      isActionEnabled: false,
    });
  });

  it('offline, a surah not on the phone says it comes back online, and cannot be asked', () => {
    expect(downloadRow({ state: 'absent' }, online)).toMatchObject({
      line: null,
      action: 'download',
      isActionEnabled: true,
    });
    expect(downloadRow({ state: 'absent' }, offline)).toMatchObject({
      line: { key: 'downloads.offlineLater' },
      tone: 'faded',
      isActionEnabled: false,
    });
  });
});
