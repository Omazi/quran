import { buildListeningQueue, createRepeatPlan, type VerseCounts } from '@/domain/audio';
import type { VerseRef } from '@/domain/quran';

import {
  createListeningSession,
  type PlayerStatus,
  type RecitationPlayerPort,
  type SessionState,
  type SilenceTimer,
} from '../listening-session';

const verseCountOf: VerseCounts = (surah) => ({ 12: 111, 112: 4, 113: 5 })[surah] ?? 7;

function fakePlayer() {
  const calls: string[] = [];
  let listener: ((status: PlayerStatus) => void) | null = null;
  const player: RecitationPlayerPort = {
    load: (uri) => calls.push(`load ${uri}`),
    play: () => calls.push('play'),
    pause: () => calls.push('pause'),
    onStatus(next) {
      listener = next;
      return () => (listener = null);
    },
    release: () => calls.push('release'),
  };
  return {
    player,
    calls,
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
      'play',
      'load https://x/1-1.mp3',
      'play',
      'load https://x/113-1.mp3',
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
    expect(session.state()).toMatchObject({ phase: 'unavailable', index: 0 });
    expect(player.calls).toEqual(['pause']);
  });

  it('refuses a start outside the queue', () => {
    const { session } = setUp();
    expect(() => session.playQueue(queue, 3)).toThrow(RangeError);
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
