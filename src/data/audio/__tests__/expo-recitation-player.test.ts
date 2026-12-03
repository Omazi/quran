import {
  createExpoRecitationPlayer,
  type ExpoAudioForRecitations,
} from '../expo-recitation-player';
import type { PlayerStatus } from '../listening-session';

type Status = {
  currentTime: number;
  duration: number;
  didJustFinish: boolean;
  playing?: boolean;
  error?: string | null;
};

function fakeExpoAudio() {
  const calls: string[] = [];
  let listener: ((status: Status) => void) | null = null;
  const audio: ExpoAudioForRecitations = {
    createAudioPlayer: (_source, options) => {
      calls.push(`create every ${options.updateInterval} ms`);
      return {
        replace: (source) => calls.push(`replace ${source.uri}`),
        play: () => calls.push('play'),
        pause: () => calls.push('pause'),
        remove: () => calls.push('remove'),
        setPlaybackRate: (rate) => calls.push(`rate ${rate}`),
        setActiveForLockScreen: (active, metadata, options) =>
          calls.push(
            `lock screen ${active} ${JSON.stringify(metadata)} ${JSON.stringify(options)}`,
          ),
        updateLockScreenMetadata: (metadata) =>
          calls.push(`lock update ${JSON.stringify(metadata)}`),
        clearLockScreenControls: () => calls.push('lock clear'),
        addListener: (_event, next) => {
          listener = next;
          return { remove: () => (listener = null) };
        },
      };
    },
  };
  return { audio, calls, emit: (status: Status) => listener?.(status) };
}

describe('the expo-audio player of a reciter', () => {
  it('loads an address, plays, pauses, sets the speed and lets the player go', () => {
    const { audio, calls } = fakeExpoAudio();
    const player = createExpoRecitationPlayer(() => audio);
    player.load('https://everyayah.com/data/Alafasy_128kbps/001001.mp3');
    player.setRate?.(1.25);
    player.play();
    player.pause();
    player.release();
    expect(calls).toEqual([
      'create every 100 ms',
      'replace https://everyayah.com/data/Alafasy_128kbps/001001.mp3',
      'rate 1.25',
      'play',
      'pause',
      'remove',
    ]);
  });

  it('reports the position and the length in milliseconds, the end, the pause and the failure', () => {
    const { audio, emit } = fakeExpoAudio();
    const player = createExpoRecitationPlayer(() => audio);
    const reports: PlayerStatus[] = [];
    const stop = player.onStatus((status) => reports.push(status));
    emit({ currentTime: 1.2345, duration: 5.97, didJustFinish: false, playing: true, error: null });
    emit({ currentTime: 5.97, duration: 5.97, didJustFinish: true });
    emit({ currentTime: 0, duration: 0, didJustFinish: false, playing: false, error: 'offline' });
    stop();
    emit({ currentTime: 0, duration: 5.97, didJustFinish: false });
    expect(reports).toEqual([
      { positionMs: 1235, durationMs: 5970, finished: false, isPlaying: true, error: null },
      { positionMs: 5970, durationMs: 5970, finished: true },
      { positionMs: 0, durationMs: 0, finished: false, isPlaying: false, error: 'offline' },
    ]);
  });

  it('shows the verse and the reciter on the lock screen, with play and pause only', () => {
    const { audio, calls } = fakeExpoAudio();
    const player = createExpoRecitationPlayer(() => audio);
    player.setNowPlaying({ title: 'Yusuf, verset 80', artist: 'Mishary Rashid Alafasy' });
    player.setNowPlaying({ title: 'Yusuf, verset 81', artist: 'Mishary Rashid Alafasy' });
    player.setNowPlaying(null);
    player.setNowPlaying(null);
    expect(calls.slice(1)).toEqual([
      'lock screen true {"title":"Yusuf, verset 80","artist":"Mishary Rashid Alafasy"} ' +
        '{"showSeekForward":false,"showSeekBackward":false,"showNextTrack":false,"showPreviousTrack":false}',
      'lock update {"title":"Yusuf, verset 81","artist":"Mishary Rashid Alafasy"}',
      'lock clear',
    ]);
  });

  it('takes its controls off the lock screen when it is let go', () => {
    const { audio, calls } = fakeExpoAudio();
    const player = createExpoRecitationPlayer(() => audio);
    player.setNowPlaying({ title: 'Al-Fatiha, verset 1', artist: 'Mahmoud Khalil Al-Husary' });
    player.release();
    expect(calls.slice(-2)).toEqual(['lock clear', 'remove']);
  });
});
