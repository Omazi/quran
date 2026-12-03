import { buildListeningQueue, createRepeatPlan, type VerseCounts } from '@/domain/audio';
import type { VerseRef } from '@/domain/quran';

import {
  createListeningSession,
  type PlayerStatus,
  type RecitationPlayerPort,
  type SessionState,
  type SilenceTimer,
  type TrackNeighbours,
} from '../listening-session';

const verseCountOf: VerseCounts = (surah) => ({ 12: 111, 112: 4, 113: 5 })[surah] ?? 7;

function fakePlayer() {
  const calls: string[] = [];
  const around: (TrackNeighbours | undefined)[] = [];
  let listener: ((status: PlayerStatus) => void) | null = null;
  const player: RecitationPlayerPort = {
    load: (uri, neighbours) => {
      calls.push(`load ${uri}`);
      around.push(neighbours);
    },
    holdSilence: () => calls.push('silence'),
    play: () => calls.push('play'),
    pause: () => calls.push('pause'),
    onStatus(next) {
      listener = next;
      return () => (listener = null);
    },
    setRate: (rate) => calls.push(`rate ${rate}`),
    release: () => calls.push('release'),
  };
  return {
    player,
    calls,
    around,
    status: (status: PlayerStatus) => listener?.(status),
    finish: (durationMs: number) =>
      listener?.({ positionMs: durationMs, durationMs, finished: true }),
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
  const fireLast = () => {
    const entry = pending[pending.length - 1];
    if (entry && !entry.cancelled) entry.done();
  };
  return { timer, pending, fireLast };
}

const streamOf = (recording: VerseRef) => `https://x/${recording.surah}-${recording.verse}.mp3`;

function setUp(sourceOf: (recording: VerseRef) => string | null = streamOf) {
  const player = fakePlayer();
  const silence = fakeTimer();
  const states: SessionState[] = [];
  const session = createListeningSession({
    player: player.player,
    timer: silence.timer,
    sourceOf,
    onChange: (state) => states.push(state),
  });
  return { session, player, silence, states };
}

describe('rule 4 — the session plays the queue in turn', () => {
  const queue = buildListeningQueue(
    { surah: 112, verse: 4 },
    { surah: 113, verse: 1 },
    verseCountOf,
  );

  it('plays each item, the basmala from 1:1, and ends after the last', () => {
    const { session, player } = setUp();
    session.playQueue(queue, 0);
    player.finish(4000);
    player.finish(5000);
    player.finish(3000);
    expect(player.calls).toEqual([
      'load https://x/112-4.mp3',
      'rate 1',
      'play',
      'load https://x/1-1.mp3',
      'rate 1',
      'play',
      'load https://x/113-1.mp3',
      'rate 1',
      'play',
      'pause',
    ]);
    expect(session.state()).toEqual({ phase: 'ended' });
  });

  it('follows the position of the recording', () => {
    const { session, player } = setUp();
    session.playQueue(queue, 0);
    player.status({ positionMs: 1200, durationMs: 4000, finished: false });
    expect(session.state()).toMatchObject({ phase: 'playing', index: 0, positionMs: 1200 });
  });

  it('pauses and resumes', () => {
    const { session, player } = setUp();
    session.playQueue(queue, 0);
    session.pause();
    expect(session.state()).toMatchObject({ phase: 'paused' });
    session.resume();
    expect(session.state()).toMatchObject({ phase: 'playing' });
    expect(player.calls.slice(-2)).toEqual(['pause', 'play']);
  });

  it('says when a recording cannot be played (offline, not downloaded)', () => {
    const { session, player } = setUp(() => null);
    session.playQueue(queue, 0);
    expect(session.state()).toMatchObject({ phase: 'unavailable', index: 0, reason: 'offline' });
    expect(player.calls).toEqual(['pause']);
  });

  it('says a stream that does not play is out of reach (offline)', () => {
    const { session, player } = setUp();
    session.playQueue(queue, 0);
    player.status({ positionMs: 0, durationMs: 0, finished: false, error: 'network' });
    expect(session.state()).toMatchObject({ phase: 'unavailable', index: 0, reason: 'offline' });
  });

  it('says a downloaded file that does not play failed, not that the phone is offline', () => {
    const { session, player } = setUp(() => 'file:///doc/recitations/x/112004.mp3');
    session.playQueue(queue, 0);
    player.status({ positionMs: 0, durationMs: 0, finished: false, error: 'decode' });
    expect(session.state()).toMatchObject({ phase: 'unavailable', reason: 'failed' });
  });

  it('follows a pause and a play made outside the app (lock screen, headphones)', () => {
    const { session, player } = setUp();
    session.playQueue(queue, 0);
    // Before the player has said it plays, « not playing » is the load, not a pause.
    player.status({ positionMs: 0, durationMs: 4000, finished: false, isPlaying: false });
    expect(session.state()).toMatchObject({ phase: 'playing' });
    player.status({ positionMs: 300, durationMs: 4000, finished: false, isPlaying: true });
    player.status({ positionMs: 900, durationMs: 4000, finished: false, isPlaying: false });
    expect(session.state()).toMatchObject({ phase: 'paused', positionMs: 900 });
    player.status({ positionMs: 900, durationMs: 4000, finished: false, isPlaying: true });
    expect(session.state()).toMatchObject({ phase: 'playing' });
  });

  it('after its own resume, waits for the player to play before following its pauses', () => {
    const { session, player } = setUp();
    session.playQueue(queue, 0);
    player.status({ positionMs: 300, durationMs: 4000, finished: false, isPlaying: true });
    session.pause();
    session.resume();
    player.status({ positionMs: 300, durationMs: 4000, finished: false, isPlaying: false });
    expect(session.state()).toMatchObject({ phase: 'playing' });
  });

  it('refuses a start outside the queue', () => {
    const { session } = setUp();
    expect(() => session.playQueue(queue, 3)).toThrow(RangeError);
  });
});

describe('rule 17 — the speed of the voice', () => {
  it('applies the speed now and to every recording loaded after', () => {
    const { session, player } = setUp();
    const queue = buildListeningQueue(
      { surah: 112, verse: 1 },
      { surah: 112, verse: 2 },
      verseCountOf,
    );
    session.setSpeed(0.75);
    session.playQueue(queue, 1);
    expect(player.calls).toEqual(['rate 0.75', 'load https://x/112-1.mp3', 'rate 0.75', 'play']);
  });
});

describe('rule 16 — a new stop applies to the queue being heard', () => {
  it('swaps the queue without starting the verse again', () => {
    const { session, player } = setUp();
    const short = buildListeningQueue(
      { surah: 112, verse: 2 },
      { surah: 112, verse: 2 },
      verseCountOf,
    );
    const long = buildListeningQueue(
      { surah: 112, verse: 2 },
      { surah: 113, verse: 5 },
      verseCountOf,
    );
    session.playQueue(short, 0);
    session.replaceQueue(long, 0);
    player.finish(3000);
    expect(player.calls.filter((call) => call.startsWith('load'))).toEqual([
      'load https://x/112-2.mp3',
      'load https://x/112-3.mp3',
    ]);
  });

  it('refuses a queue whose item is not the one heard', () => {
    const { session } = setUp();
    const queue = buildListeningQueue(
      { surah: 112, verse: 2 },
      { surah: 112, verse: 3 },
      verseCountOf,
    );
    session.playQueue(queue, 0);
    expect(() => session.replaceQueue(queue, 1)).toThrow(RangeError);
  });
});

describe('rule 5 — next and previous', () => {
  const queue = buildListeningQueue(
    { surah: 112, verse: 3 },
    { surah: 113, verse: 1 },
    verseCountOf,
  );
  // 0: 112:3, 1: 112:4, 2: basmala 113, 3: 113:1

  it('goes to the next item and back to the verse before, skipping the basmala', () => {
    const { session, player } = setUp();
    session.playQueue(queue, 1);
    session.next();
    expect(session.state()).toMatchObject({ index: 2, item: { kind: 'basmala' } });
    session.next();
    session.previous();
    expect(session.state()).toMatchObject({ index: 1 });
    expect(player.calls.filter((call) => call.startsWith('load'))).toEqual([
      'load https://x/112-4.mp3',
      'load https://x/1-1.mp3',
      'load https://x/113-1.mp3',
      'load https://x/112-4.mp3',
    ]);
  });

  it('does nothing past the ends', () => {
    const { session, player } = setUp();
    session.playQueue(queue, 0);
    session.previous();
    expect(session.state()).toMatchObject({ index: 0 });
    expect(player.calls.filter((call) => call.startsWith('load'))).toHaveLength(1);
  });
});

describe('rule 6 — the session plays a repetition, with the silence to say it back', () => {
  it('listens, keeps a silence as long as the listen, then listens again', () => {
    const { session, player, silence } = setUp();
    const plan = createRepeatPlan(
      { from: { surah: 12, verse: 80 }, to: { surah: 12, verse: 80 }, timesPerVerse: 2, passes: 1 },
      verseCountOf,
    );
    session.playRepeat(plan);
    player.finish(6400);
    expect(session.state()).toMatchObject({
      phase: 'sayBack',
      silenceMs: 6400,
      step: { kind: 'sayBack', listen: 1, listensOfVerse: 2 },
    });
    silence.fireLast();
    expect(session.state()).toMatchObject({
      phase: 'playing',
      step: { kind: 'listen', listen: 2 },
    });
    player.finish(6400);
    silence.fireLast();
    expect(session.state()).toEqual({ phase: 'ended' });
    expect(player.calls.filter((call) => call.startsWith('load'))).toEqual([
      'load https://x/12-80.mp3',
      'load https://x/12-80.mp3',
    ]);
  });

  it('pauses the silence, and keeps it again whole on resume', () => {
    const { session, player, silence } = setUp();
    session.playRepeat(
      createRepeatPlan(
        {
          from: { surah: 112, verse: 1 },
          to: { surah: 112, verse: 1 },
          timesPerVerse: 3,
          passes: 1,
        },
        verseCountOf,
      ),
    );
    player.finish(2000);
    expect(session.state()).toMatchObject({ phase: 'sayBack', silenceMs: 2000 });
    session.pause();
    expect(session.state()).toMatchObject({ phase: 'paused', step: { kind: 'sayBack' } });
    expect(silence.pending[0]?.cancelled).toBe(true);
    session.resume();
    expect(session.state()).toMatchObject({ phase: 'sayBack', silenceMs: 2000 });
    silence.fireLast();
    expect(session.state()).toMatchObject({ phase: 'playing', step: { listen: 2 } });
  });

  it('cancels the silence when stopped', () => {
    const { session, player, silence } = setUp();
    const plan = createRepeatPlan(
      { from: { surah: 12, verse: 80 }, to: { surah: 12, verse: 80 }, timesPerVerse: 2, passes: 1 },
      verseCountOf,
    );
    session.playRepeat(plan);
    player.finish(1000);
    session.stop();
    silence.fireLast();
    expect(silence.pending[0]?.cancelled).toBe(true);
    expect(session.state()).toEqual({ phase: 'idle' });
  });

  it('ignores next and previous during a repetition', () => {
    const { session, player } = setUp();
    const plan = createRepeatPlan(
      { from: { surah: 12, verse: 80 }, to: { surah: 12, verse: 81 }, timesPerVerse: 1, passes: 1 },
      verseCountOf,
    );
    session.playRepeat(plan);
    session.next();
    expect(session.state()).toMatchObject({ step: { verse: { verse: 80 } } });
    expect(player.calls.filter((call) => call.startsWith('load'))).toHaveLength(1);
  });
});

describe('the session lets the player go', () => {
  it('stops listening to the player when disposed', () => {
    const { session, player } = setUp();
    session.dispose();
    expect(player.calls).toEqual(['pause', 'release']);
  });
});

describe('the lock screen arrows and the gapless turn (D103, finishings of 3 December)', () => {
  const queue = buildListeningQueue(
    { surah: 112, verse: 3 },
    { surah: 113, verse: 1 },
    verseCountOf,
  );
  // 0: 112:3, 1: 112:4, 2: basmala 113, 3: 113:1

  it('puts the verse before (skipping the basmala) and the item after in reach', () => {
    const { session, player } = setUp();
    session.playQueue(queue, 1);
    session.playQueue(queue, 3);
    expect(player.around).toEqual([
      {
        previous: 'https://x/112-3.mp3',
        next: { kind: 'recording', uri: 'https://x/1-1.mp3' },
      },
      { previous: 'https://x/112-4.mp3', next: null },
    ]);
  });

  it('leaves out of reach a neighbour that cannot be played (offline, not downloaded)', () => {
    const { session, player } = setUp((recording) =>
      recording.verse === 4 ? null : streamOf(recording),
    );
    session.playQueue(queue, 0);
    expect(player.around).toEqual([{ previous: null, next: null }]);
  });

  it('goes back from the lock screen to the verse before, skipping the basmala', () => {
    const { session, player } = setUp();
    session.playQueue(queue, 3);
    // The player went back by itself to the track before (the basmala, in the queue).
    player.status({ positionMs: 0, durationMs: 0, finished: false, wentBack: true });
    expect(session.state()).toMatchObject({ phase: 'playing', index: 1 });
    expect(player.calls.filter((call) => call.startsWith('load')).at(-1)).toBe(
      'load https://x/112-4.mp3',
    );
  });

  it('starts the first verse again when the lock screen goes back from it', () => {
    const { session, player } = setUp();
    session.playQueue(queue, 0);
    player.status({ positionMs: 0, durationMs: 0, finished: false, wentBack: true });
    expect(session.state()).toMatchObject({ phase: 'playing', index: 0 });
    expect(player.calls.filter((call) => call.startsWith('load'))).toEqual([
      'load https://x/112-3.mp3',
      'load https://x/112-3.mp3',
    ]);
  });

  it('in a repetition, puts the silence next when the say-back follows, the verse otherwise', () => {
    const { session, player } = setUp();
    session.playRepeat(
      createRepeatPlan(
        {
          from: { surah: 12, verse: 80 },
          to: { surah: 12, verse: 80 },
          timesPerVerse: 2,
          passes: 1,
        },
        verseCountOf,
      ),
    );
    session.stop();
    session.playRepeat(
      createRepeatPlan(
        {
          from: { surah: 12, verse: 80 },
          to: { surah: 12, verse: 81 },
          timesPerVerse: 1,
          passes: 1,
          sayBack: false,
        },
        verseCountOf,
      ),
    );
    expect(player.around).toEqual([
      { previous: null, next: { kind: 'silence' } },
      { previous: null, next: { kind: 'recording', uri: 'https://x/12-81.mp3' } },
    ]);
  });
});

describe('the silence to say it back is a real silence (the phone locked, D103)', () => {
  const plan = () =>
    createRepeatPlan(
      { from: { surah: 112, verse: 1 }, to: { surah: 112, verse: 1 }, timesPerVerse: 3, passes: 1 },
      verseCountOf,
    );

  it('plays the silence as sound, so that iOS keeps the app awake, and pauses it', () => {
    const { session, player } = setUp();
    session.playRepeat(plan());
    player.finish(2000);
    expect(player.calls.slice(-2)).toEqual(['silence', 'play']);
    session.pause();
    expect(player.calls.at(-1)).toBe('pause');
    session.resume();
    expect(player.calls.slice(-2)).toEqual(['silence', 'play']);
  });

  it('follows a pause from the lock screen in the silence, and keeps it whole on play', () => {
    const { session, player, silence } = setUp();
    session.playRepeat(plan());
    player.finish(2000);
    // The silence is heard, then paused from the lock screen.
    player.status({ positionMs: 100, durationMs: 10000, finished: false, isPlaying: true });
    player.status({ positionMs: 900, durationMs: 10000, finished: false, isPlaying: false });
    expect(session.state()).toMatchObject({ phase: 'paused', step: { kind: 'sayBack' } });
    expect(silence.pending[0]?.cancelled).toBe(true);
    player.status({ positionMs: 900, durationMs: 10000, finished: false, isPlaying: true });
    expect(session.state()).toMatchObject({ phase: 'sayBack', silenceMs: 2000 });
    silence.fireLast();
    expect(session.state()).toMatchObject({ phase: 'playing', step: { listen: 2 } });
  });
});
