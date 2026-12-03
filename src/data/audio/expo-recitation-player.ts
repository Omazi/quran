import {
  systemSilenceTimer,
  type PlayerStatus,
  type RecitationPlayerPort,
  type SilenceTimer,
  type UpcomingTrack,
} from './listening-session';

/** How often the player reports its position: enough for a word, light on the battery. */
const STATUS_INTERVAL_MS = 100;
const MS_PER_SECOND = 1000;
/**
 * A recording asked to play that is still not heard after this long has failed: iOS reports no
 * failure for a playlist (expo-audio 58, `AudioPlaylist.swift`), only a voice that never comes.
 * Long enough for a slow network to fill its first second.
 */
export const RECITATION_STALL_MS = 20_000;
/**
 * The tracks already heard stay in the list (taking one away would start the one heard again,
 * `rebuildPlaylist`). Past this many, the next turn starts a fresh list: the voice has just begun.
 */
const MAX_TRACKS_BEHIND = 64;

/** What the lock screen and Control Center show of what plays (the system's Now Playing). */
export interface NowPlaying {
  /** « Yusuf, verset 80 ». */
  readonly title: string;
  /** The reciter's name. */
  readonly artist: string;
  /** The reciter's seal (a `file://` picture), the artwork of the lock screen; absent: none. */
  readonly artworkUrl?: string;
  /**
   * The arrows « previous » and « next » go from verse to verse; false during a repetition, where
   * they would do nothing (playing-audio.md › Avoid repurposing audio controls).
   */
  readonly canSkip?: boolean;
}

interface LockScreenMetadata {
  title?: string;
  artist?: string;
  artworkUrl?: string;
}

interface LockScreenOptions {
  showSeekForward?: boolean;
  showSeekBackward?: boolean;
  showNextTrack?: boolean;
  showPreviousTrack?: boolean;
}

interface PlaylistStatus {
  currentIndex: number;
  currentTime: number;
  duration: number;
  didJustFinish: boolean;
  playing?: boolean;
  /** Android only: `{ message, code }`. */
  error?: unknown;
}

/** The part of an expo-audio 58 `AudioPlaylist` that is used. */
interface ExpoPlaylist {
  add(source: { uri: string }): void;
  remove(index: number): void;
  clear(): void;
  skipTo(index: number): void;
  play(): void;
  pause(): void;
  playbackRate: number;
  setActiveForLockScreen(
    active: boolean,
    metadata?: LockScreenMetadata,
    options?: LockScreenOptions,
  ): void;
  updateLockScreenMetadata(metadata: LockScreenMetadata): void;
  clearLockScreenControls(): void;
  addListener(
    event: 'playlistStatusUpdate',
    listener: (status: PlaylistStatus) => void,
  ): { remove(): void };
  destroy(): void;
}

/** The part of expo-audio that is used (what a test or the web replaces). */
export interface ExpoAudioForRecitations {
  createAudioPlaylist(options: { updateInterval: number }): ExpoPlaylist;
}

export type ExpoRecitationPlayer = RecitationPlayerPort & {
  /** Shows what plays on the lock screen, or takes it away (null). */
  setNowPlaying(info: NowPlaying | null): void;
};

export interface ExpoRecitationPlayerOptions {
  /** The address of the silent sound played while the person says the verse back. */
  readonly silenceUri: () => string;
  /** Waits for a voice that does not come (`RECITATION_STALL_MS`). */
  readonly timer?: SilenceTimer;
}

type Track = UpcomingTrack;

const sameTrack = (a: Track | undefined, b: Track | null): boolean =>
  a === undefined || b === null
    ? a === undefined && b === null
    : a.kind === b.kind && (a.kind === 'silence' || (b.kind === 'recording' && a.uri === b.uri));

function errorText(error: unknown): string | null | undefined {
  if (error === undefined || error === null) return error;
  if (typeof error === 'string') return error;
  if (typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message;
  }
  return 'failed';
}

/**
 * The player of a reciter, on expo-audio's playlist (MIT, already in the app for the sounds of the
 * interface, D64). Why a playlist and not a single player (D103, finishings of 3 December): the
 * lock screen's « previous » and « next » only work for a playlist in expo-audio 58
 * (`MediaController.swift`: `supportsNextTrack`), and a list turns from one verse to the next by
 * itself, without a gap, even while the app sleeps.
 *
 * The list holds the verse before, the verse heard and the next one (or the silence to say it
 * back); the session still decides everything: when the list turns by itself, this player says
 * the track before has finished, and the session's next `load` of that same track keeps it
 * playing. When the lock screen goes back, it says so (`wentBack`), and the session chooses.
 * Background playback needs the audio session of `recitation-audio-session.ts` and expo-audio's
 * config plugin in app.json.
 */
export function createExpoRecitationPlayer(
  // Loaded at first use, as in features/listening/speech-engine-door.ts. `as`: `require` is
  // untyped; ExpoAudioForRecitations is the subset of expo-audio 58's types that is used.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  loadAudio: () => ExpoAudioForRecitations = () => require('expo-audio') as ExpoAudioForRecitations,
  { silenceUri, timer = systemSilenceTimer }: ExpoRecitationPlayerOptions = {
    silenceUri: () => '',
  },
): ExpoRecitationPlayer {
  const playlist = loadAudio().createAudioPlaylist({ updateInterval: STATUS_INTERVAL_MS });
  const listeners = new Set<(status: PlayerStatus) => void>();
  let tracks: Track[] = [];
  /** The track heard, as this player counts it. */
  let current = 0;
  /** After a new list, the reports until the list stands on `current` are about its building. */
  let isSettling = false;
  /** The list has just turned by itself: a `load` of the track it turned to keeps it. */
  let hasTurned = false;
  let lastPositionMs = 0;
  let lastDurationMs = 0;
  /** The track heard has been heard (a position past 0 while playing). */
  let isHeard = false;
  let wantsToPlay = false;
  let cancelStall: (() => void) | null = null;
  let lockScreen: { canSkip: boolean } | null = null;

  const emit = (status: PlayerStatus) => {
    for (const listener of [...listeners]) listener(status);
  };

  const add = (track: Track) => {
    tracks.push(track);
    playlist.add({ uri: track.kind === 'silence' ? silenceUri() : track.uri });
  };

  function stopWaiting(): void {
    cancelStall?.();
    cancelStall = null;
  }

  function waitForVoice(): void {
    stopWaiting();
    if (!wantsToPlay || isHeard || tracks[current]?.kind !== 'recording') return;
    cancelStall = timer.start(RECITATION_STALL_MS, () => {
      cancelStall = null;
      if (!wantsToPlay || isHeard) return;
      emit({
        positionMs: lastPositionMs,
        durationMs: lastDurationMs,
        finished: false,
        error: 'stalled',
      });
    });
  }

  function startTrack(): void {
    lastPositionMs = 0;
    lastDurationMs = 0;
    isHeard = false;
    waitForVoice();
  }

  /** A fresh list: `previous`, `heard`, `next`, standing on `heard`. */
  function rebuild(previous: Track | null, heard: Track, next: Track | null): void {
    playlist.clear();
    tracks = [];
    if (previous !== null) add(previous);
    add(heard);
    if (next !== null) add(next);
    current = previous === null ? 0 : 1;
    if (current > 0) playlist.skipTo(current);
    isSettling = true;
    startTrack();
  }

  /** Puts `next` after the track heard; tracks after it are taken away (no restart). */
  function setNext(next: Track | null): void {
    if (sameTrack(tracks[current + 1], next) && tracks.length === current + (next ? 2 : 1)) return;
    for (let index = tracks.length - 1; index > current; index -= 1) {
      playlist.remove(index);
      tracks.splice(index, 1);
    }
    if (next !== null) add(next);
  }

  /** One piece of silence always waits after the one heard. */
  function keepSilenceAhead(): void {
    if (tracks[current]?.kind === 'silence' && current === tracks.length - 1) {
      add({ kind: 'silence' });
    }
  }

  function onTurn(index: number): void {
    const before = tracks[current];
    const finishedMs = lastDurationMs;
    const isForward = index > current;
    current = index;
    startTrack();
    if (tracks[current]?.kind === 'silence') keepSilenceAhead();
    // One piece of silence after another: still the same silence for the session.
    if (isForward && before?.kind === 'silence' && tracks[current]?.kind === 'silence') return;
    hasTurned = true;
    try {
      emit(
        isForward
          ? { positionMs: finishedMs, durationMs: finishedMs, finished: true }
          : { positionMs: 0, durationMs: 0, finished: false, wentBack: true },
      );
    } finally {
      hasTurned = false;
    }
  }

  const subscription = playlist.addListener('playlistStatusUpdate', (status) => {
    if (isSettling) {
      if (status.currentIndex !== current) return;
      isSettling = false;
    }
    if (status.currentIndex !== current) {
      if (status.currentIndex < 0 || status.currentIndex >= tracks.length) return;
      onTurn(status.currentIndex);
      // The session may have asked for a fresh list meanwhile: this report is not about it.
      if (isSettling || status.currentIndex !== current) return;
    }
    const positionMs = Math.round(status.currentTime * MS_PER_SECOND);
    const durationMs = Math.round(status.duration * MS_PER_SECOND);
    lastPositionMs = positionMs;
    if (durationMs > 0) lastDurationMs = durationMs;
    if (status.playing === true && positionMs > 0 && !isHeard) {
      isHeard = true;
      stopWaiting();
    }
    const error = errorText(status.error);
    emit({
      positionMs,
      durationMs,
      finished: status.didJustFinish,
      ...(status.playing === undefined ? {} : { isPlaying: status.playing }),
      ...(error === undefined ? {} : { error }),
    });
  });

  return {
    load(uri, around) {
      const heard: Track = { kind: 'recording', uri };
      const next = around?.next ?? null;
      const isKept = hasTurned && sameTrack(tracks[current], heard) && current <= MAX_TRACKS_BEHIND;
      if (isKept) {
        setNext(next);
        return;
      }
      const previous = around?.previous ?? null;
      rebuild(previous === null ? null : { kind: 'recording', uri: previous }, heard, next);
    },
    updateNeighbours(around) {
      setNext(around.next);
    },
    holdSilence() {
      if (tracks[current]?.kind === 'silence') {
        keepSilenceAhead();
        return;
      }
      rebuild(null, { kind: 'silence' }, { kind: 'silence' });
    },
    play() {
      wantsToPlay = true;
      playlist.play();
      waitForVoice();
    },
    pause() {
      wantsToPlay = false;
      stopWaiting();
      playlist.pause();
    },
    setRate(rate) {
      playlist.playbackRate = rate;
    },
    onStatus(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setNowPlaying(info) {
      if (info === null) {
        if (lockScreen !== null) playlist.clearLockScreenControls();
        lockScreen = null;
        return;
      }
      const metadata: LockScreenMetadata = {
        title: info.title,
        artist: info.artist,
        ...(info.artworkUrl === undefined ? {} : { artworkUrl: info.artworkUrl }),
      };
      const canSkip = info.canSkip ?? false;
      if (lockScreen !== null && lockScreen.canSkip === canSkip) {
        playlist.updateLockScreenMetadata(metadata);
        return;
      }
      // A ten-second jump in a verse of a few seconds would be no use: the arrows go from verse
      // to verse instead (iOS shows one or the other, `MediaController.swift`).
      playlist.setActiveForLockScreen(true, metadata, {
        showSeekForward: false,
        showSeekBackward: false,
        showNextTrack: canSkip,
        showPreviousTrack: canSkip,
      });
      lockScreen = { canSkip };
    },
    release() {
      stopWaiting();
      subscription.remove();
      listeners.clear();
      if (lockScreen !== null) playlist.clearLockScreenControls();
      lockScreen = null;
      playlist.destroy();
    },
  };
}
