import {
  createExpoRecitationPlayer,
  type ExpoAudioForRecitations,
} from '../expo-recitation-player';
import type { PlayerStatus } from '../listening-session';

function fakeExpoAudio() {
  const calls: string[] = [];
  let listener:
    ((status: { currentTime: number; duration: number; didJustFinish: boolean }) => void) | null =
    null;
  const audio: ExpoAudioForRecitations = {
    createAudioPlayer: (_source, options) => {
      calls.push(`create every ${options.updateInterval} ms`);
      return {
        replace: (source) => calls.push(`replace ${source.uri}`),
        play: () => calls.push('play'),
        pause: () => calls.push('pause'),
        remove: () => calls.push('remove'),
        addListener: (_event, next) => {
          listener = next;
          return { remove: () => (listener = null) };
        },
      };
    },
  };
  return {
    audio,
    calls,
    emit: (status: Parameters<NonNullable<typeof listener>>[0]) => listener?.(status),
  };
}

describe('the expo-audio player of a reciter', () => {
  it('loads an address, plays, pauses and lets the player go', () => {
    const { audio, calls } = fakeExpoAudio();
    const player = createExpoRecitationPlayer(() => audio);
    player.load('https://everyayah.com/data/Alafasy_128kbps/001001.mp3');
    player.play();
    player.pause();
    player.release();
    expect(calls).toEqual([
      'create every 100 ms',
      'replace https://everyayah.com/data/Alafasy_128kbps/001001.mp3',
      'play',
      'pause',
      'remove',
    ]);
  });

  it('reports the position and the length in milliseconds, and the end', () => {
    const { audio, emit } = fakeExpoAudio();
    const player = createExpoRecitationPlayer(() => audio);
    const reports: PlayerStatus[] = [];
    const stop = player.onStatus((status) => reports.push(status));
    emit({ currentTime: 1.2345, duration: 5.97, didJustFinish: false });
    emit({ currentTime: 5.97, duration: 5.97, didJustFinish: true });
    stop();
    emit({ currentTime: 0, duration: 5.97, didJustFinish: false });
    expect(reports).toEqual([
      { positionMs: 1235, durationMs: 5970, finished: false },
      { positionMs: 5970, durationMs: 5970, finished: true },
    ]);
  });
});
