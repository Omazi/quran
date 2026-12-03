import {
  RECITATION_STALL_MS,
  createExpoRecitationPlayer,
  type ExpoAudioForRecitations,
} from '../expo-recitation-player';
import type { PlayerStatus, SilenceTimer } from '../listening-session';

type Status = {
  currentIndex: number;
  currentTime: number;
  duration: number;
  didJustFinish: boolean;
  playing?: boolean;
  error?: unknown;
};

const SILENCE = 'file:///app/silence.m4a';
const A = 'https://everyayah.com/data/Alafasy_128kbps/012079.mp3';
const B = 'https://everyayah.com/data/Alafasy_128kbps/012080.mp3';
const C = 'https://everyayah.com/data/Alafasy_128kbps/012081.mp3';
const D = 'https://everyayah.com/data/Alafasy_128kbps/012082.mp3';

/** expo-audio's playlist, as far as the calls go: the tracks it holds, nothing played. */
function fakeExpoAudio() {
  const calls: string[] = [];
  const tracks: string[] = [];
  let listener: ((status: Status) => void) | null = null;
  const short = (uri: string) => (uri === SILENCE ? 'silence' : uri.slice(-10, -4));
  const audio: ExpoAudioForRecitations = {
    createAudioPlaylist: (options) => {
      calls.push(`create every ${options.updateInterval} ms`);
      return {
        add: (source) => {
          tracks.push(source.uri);
          calls.push(`add ${short(source.uri)}`);
        },
        remove: (index) => {
          tracks.splice(index, 1);
          calls.push(`remove ${index}`);
        },
        clear: () => {
          tracks.length = 0;
          calls.push('clear');
        },
        skipTo: (index) => calls.push(`skip ${index}`),
        play: () => calls.push('play'),
        pause: () => calls.push('pause'),
        set playbackRate(rate: number) {
          calls.push(`rate ${rate}`);
        },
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
        destroy: () => calls.push('destroy'),
      };
    },
  };
  return {
    audio,
    calls,
    tracks: () => tracks.map(short),
    emit: (status: Status) => listener?.(status),
  };
}

function fakeTimer() {
  const pending: { ms: number; done: () => void; cancelled: boolean }[] = [];
  const timer: SilenceTimer = {
    start(ms, done) {
      const entry = { ms, done, cancelled: false };
      pending.push(entry);
      return () => (entry.cancelled = true);
    },
  };
  return { timer, pending };
}

function setUp() {
  const expo = fakeExpoAudio();
  const stall = fakeTimer();
  const player = createExpoRecitationPlayer(() => expo.audio, {
    silenceUri: () => SILENCE,
    timer: stall.timer,
  });
  const reports: PlayerStatus[] = [];
  player.onStatus((status) => reports.push(status));
  const at = (currentIndex: number, currentTime: number, extra: Partial<Status> = {}) =>
    expo.emit({ currentIndex, currentTime, duration: 6, didJustFinish: false, ...extra });
  return { ...expo, player, reports, stall, at };
}

describe('the expo-audio playlist of a reciter (D103, finishings of 3 December)', () => {
  it('holds the verse before, the verse heard and the next, and starts on the one heard', () => {
    const { player, calls, tracks } = setUp();
    player.load(B, { previous: A, next: { kind: 'recording', uri: C } });
    player.setRate?.(1.25);
    player.play();
    player.pause();
    expect(tracks()).toEqual(['012079', '012080', '012081']);
    expect(calls).toEqual([
      'create every 100 ms',
      'clear',
      'add 012079',
      'add 012080',
      'add 012081',
      'skip 1',
      'rate 1.25',
      'play',
      'pause',
    ]);
  });

  it('reports the position of the track heard, and ignores the reports of the rebuilding', () => {
    const { player, reports, at } = setUp();
    player.load(B, { previous: A, next: null });
    at(0, 0); // the list as it was being built: not a turn back
    at(1, 1.2345, { playing: true });
    expect(reports).toEqual([
      { positionMs: 1235, durationMs: 6000, finished: false, isPlaying: true },
    ]);
  });

  it('turns to the next track by itself: says the one before finished, and keeps the next', () => {
    const { player, reports, calls, tracks, at } = setUp();
    player.load(A, { previous: null, next: { kind: 'recording', uri: B } });
    player.play();
    at(0, 5.9, { playing: true });
    const seen: string[] = [];
    player.onStatus((status) => {
      if (!status.finished) return;
      seen.push('finished');
      // The session asks for the track the player already turned to: it is kept, not reloaded.
      player.load(B, { previous: A, next: { kind: 'recording', uri: C } });
    });
    at(1, 0.1, { playing: true });
    expect(seen).toEqual(['finished']);
    expect(reports.at(-2)).toEqual({ positionMs: 6000, durationMs: 6000, finished: true });
    expect(calls.filter((call) => call === 'clear')).toHaveLength(1);
    expect(tracks()).toEqual(['012079', '012080', '012081']);
  });

  it('replaces a next track that no longer fits, without touching the one heard', () => {
    const { player, calls, tracks } = setUp();
    player.load(A, { previous: null, next: { kind: 'recording', uri: B } });
    player.updateNeighbours?.({ previous: null, next: { kind: 'recording', uri: D } });
    player.updateNeighbours?.({ previous: null, next: null });
    expect(tracks()).toEqual(['012079']);
    expect(calls.slice(-3)).toEqual(['remove 1', 'add 012082', 'remove 1']);
  });

  it('says when the lock screen went back to the track before', () => {
    const { player, reports, at } = setUp();
    player.load(B, { previous: A, next: null });
    at(1, 2, { playing: true });
    at(0, 0, { playing: true });
    expect(reports.slice(-2)).toEqual([
      { positionMs: 0, durationMs: 0, finished: false, wentBack: true },
      { positionMs: 0, durationMs: 6000, finished: false, isPlaying: true },
    ]);
  });

  it('loads anew a track asked outside a turn, even the same address (start it again)', () => {
    const { player, calls } = setUp();
    player.load(A, { previous: null, next: null });
    player.load(A, { previous: null, next: null });
    expect(calls.filter((call) => call === 'clear')).toHaveLength(2);
  });

  it('says the end of the last track', () => {
    const { player, reports, at } = setUp();
    player.load(A, { previous: null, next: null });
    at(0, 3, { playing: true });
    at(0, 6, { playing: false, didJustFinish: true });
    expect(reports.at(-1)).toMatchObject({ finished: true, durationMs: 6000 });
  });

  it('passes on the failure Android reports', () => {
    const { player, reports, at } = setUp();
    player.load(A, { previous: null, next: null });
    at(0, 0, { playing: false, error: { message: 'Unable to connect', code: 2001 } });
    expect(reports.at(-1)).toMatchObject({ error: 'Unable to connect' });
  });
});

describe('the silence to say it back, played as sound', () => {
  it('plays a silent sound, one piece ahead, as long as the session wants', () => {
    const { player, tracks, reports, at } = setUp();
    player.load(A, { previous: null, next: { kind: 'silence' } });
    player.play();
    at(0, 5, { playing: true });
    let turns = 0;
    player.onStatus((status) => {
      if (status.finished) {
        turns += 1;
        player.holdSilence?.();
      }
    });
    at(1, 0.1, { playing: true });
    expect(turns).toBe(1);
    expect(tracks()).toEqual(['012079', 'silence', 'silence']);
    // From one piece of silence to the next: nothing is said to the session.
    at(2, 0.1, { playing: true });
    expect(turns).toBe(1);
    expect(tracks()).toEqual(['012079', 'silence', 'silence', 'silence']);
    expect(reports.some((status) => status.wentBack)).toBe(false);
  });

  it('starts a silence of its own when nothing silent is in the list', () => {
    const { player, tracks, calls } = setUp();
    player.load(A, { previous: null, next: null });
    player.holdSilence?.();
    expect(tracks()).toEqual(['silence', 'silence']);
    expect(calls.slice(-3)).toEqual(['clear', 'add silence', 'add silence']);
  });
});

describe('a stream that never starts (iOS reports no failure for a playlist)', () => {
  it('says it failed when nothing is heard in time', () => {
    const { player, reports, stall, at } = setUp();
    player.load(A, { previous: null, next: null });
    player.play();
    expect(stall.pending.at(-1)?.ms).toBe(RECITATION_STALL_MS);
    at(0, 0, { playing: false });
    stall.pending.at(-1)?.done();
    expect(reports.at(-1)).toMatchObject({ error: 'stalled' });
  });

  it('stops waiting once the voice is heard, or when paused', () => {
    const { player, reports, stall, at } = setUp();
    player.load(A, { previous: null, next: null });
    player.play();
    at(0, 0.3, { playing: true });
    expect(stall.pending.at(-1)?.cancelled).toBe(true);
    player.load(B, { previous: null, next: null });
    player.play();
    player.pause();
    expect(stall.pending.at(-1)?.cancelled).toBe(true);
    expect(reports.some((status) => status.error === 'stalled')).toBe(false);
  });
});

describe('the lock screen', () => {
  const metadata = {
    title: 'Yusuf, verset 80',
    artist: 'Mishary Rashid Alafasy',
    artworkUrl: 'file:///app/seal.png',
  };

  it('shows the verse, the reciter, the seal, and the arrows from verse to verse', () => {
    const { player, calls } = setUp();
    player.setNowPlaying({ ...metadata, canSkip: true });
    player.setNowPlaying({ ...metadata, title: 'Yusuf, verset 81', canSkip: true });
    player.setNowPlaying(null);
    player.setNowPlaying(null);
    expect(calls.slice(1)).toEqual([
      `lock screen true ${JSON.stringify(metadata)} ` +
        '{"showSeekForward":false,"showSeekBackward":false,"showNextTrack":true,"showPreviousTrack":true}',
      `lock update ${JSON.stringify({ ...metadata, title: 'Yusuf, verset 81' })}`,
      'lock clear',
    ]);
  });

  it('hides the arrows during a repetition (a control that does nothing is not shown)', () => {
    const { player, calls } = setUp();
    player.setNowPlaying({ ...metadata, canSkip: true });
    player.setNowPlaying({ ...metadata, canSkip: false });
    expect(calls.at(-1)).toBe(
      `lock screen true ${JSON.stringify(metadata)} ` +
        '{"showSeekForward":false,"showSeekBackward":false,"showNextTrack":false,"showPreviousTrack":false}',
    );
  });

  it('takes its controls off the lock screen when it is let go', () => {
    const { player, calls } = setUp();
    player.setNowPlaying({ ...metadata, canSkip: true });
    player.release();
    expect(calls.slice(-2)).toEqual(['lock clear', 'destroy']);
  });
});
