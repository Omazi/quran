import type { SurahDownloadStatus } from '@/domain/audio';

import type { DownloadsSnapshot } from './recitation-controller';

const PERCENT = 100;

/** The share done, in whole percent: a file is a verse (and the basmala), not a fixed size. */
function percentOf(done: number, total: number): number {
  return total > 0 ? Math.floor((done / total) * PERCENT) : 0;
}

/** What the button of a surah's row does. */
export type DownloadAction = 'download' | 'pause' | 'cancel' | 'resume' | 'delete';

export interface DownloadRowView {
  /** The key of the state line in `recitations.downloads`, or null for no line. */
  readonly line: { readonly key: string; readonly percent?: number } | null;
  /** `ok`: done (green and a check, never the colour alone); `hold`: stopped; `faded`: unreachable. */
  readonly tone: 'ok' | 'hold' | 'plain' | 'faded';
  readonly action: DownloadAction;
  readonly isActionEnabled: boolean;
  /** The water line of a surah partly on the phone, 0 to 1; null without one. */
  readonly progress: number | null;
}

/**
 * The row of a surah in the downloads (maquette `downloads`, `downloads-offline`): its state in
 * words (downloaded, downloading, waiting, stopped), the water line of what is done, and the one
 * button that fits. Offline, what is on the phone stays; the rest says when it comes back.
 */
export function downloadRow(
  status: SurahDownloadStatus,
  { isOffline, waiting }: { isOffline: boolean; waiting: DownloadsSnapshot['waiting'] },
): DownloadRowView {
  switch (status.state) {
    case 'downloaded':
      return {
        line: { key: 'downloads.downloaded' },
        tone: 'ok',
        action: 'delete',
        isActionEnabled: true,
        progress: null,
      };
    case 'downloading':
      return {
        line: {
          key: 'downloads.progress',
          percent: percentOf(status.filesDone, status.filesTotal),
        },
        tone: 'plain',
        action: 'pause',
        isActionEnabled: true,
        progress: status.filesTotal > 0 ? status.filesDone / status.filesTotal : 0,
      };
    case 'queued':
      return {
        line: {
          key:
            waiting === 'wifi'
              ? 'downloads.waitingWifi'
              : waiting === 'offline' || isOffline
                ? 'downloads.waitingNetwork'
                : 'downloads.waiting',
        },
        tone: 'plain',
        action: 'cancel',
        isActionEnabled: true,
        progress: null,
      };
    case 'interrupted':
      return {
        line: isOffline
          ? { key: 'downloads.paused' }
          : { key: 'downloads.progress', percent: percentOf(status.filesDone, status.filesTotal) },
        tone: isOffline ? 'hold' : 'plain',
        action: 'resume',
        isActionEnabled: !isOffline,
        progress: status.filesDone / status.filesTotal,
      };
    case 'absent':
      return {
        line: isOffline ? { key: 'downloads.offlineLater' } : null,
        tone: isOffline ? 'faded' : 'plain',
        action: 'download',
        isActionEnabled: !isOffline,
        progress: null,
      };
  }
}
