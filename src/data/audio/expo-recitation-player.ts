import type { PlayerStatus, RecitationPlayerPort } from './listening-session';

/** How often the player reports its position: enough for a word, light on the battery. */
const STATUS_INTERVAL_MS = 100;
const MS_PER_SECOND = 1000;

/** What the lock screen and Control Center show of what plays (the system's Now Playing). */
export interface NowPlaying {
  /** « Yusuf, verset 80 ». */
  readonly title: string;
  /** The reciter's name. */
  readonly artist: string;
}

/** The part of an expo-audio player that is used. */
interface ExpoPlayer {
  replace(source: { uri: string }): void;
  play(): void;
  pause(): void;
  remove(): void;
  setPlaybackRate(rate: number): void;
  setActiveForLockScreen(
    active: boolean,
    metadata?: { title?: string; artist?: string },
    options?: {
      showSeekForward?: boolean;
      showSeekBackward?: boolean;
      showNextTrack?: boolean;
      showPreviousTrack?: boolean;
    },
  ): void;
  updateLockScreenMetadata(metadata: { title?: string; artist?: string }): void;
  clearLockScreenControls(): void;
  addListener(
    event: 'playbackStatusUpdate',
    listener: (status: {
      currentTime: number;
      duration: number;
      didJustFinish: boolean;
      playing?: boolean;
      error?: string | null;
    }) => void,
  ): { remove(): void };
}

/** The part of expo-audio that is used (what a test or the web replaces). */
export interface ExpoAudioForRecitations {
  createAudioPlayer(source: null, options: { updateInterval: number }): ExpoPlayer;
}

/**
 * The lock screen of expo-audio 58 for a single player: play and pause, the title and the reciter.
 * Its « next track » and « previous track » buttons only work for its playlists
 * (`MediaController.swift`: `supportsNextTrack` is false for a player), and a ten-second jump in
 * a verse of a few seconds would be no use: both stay hidden (playing-audio.md › Avoid
 * repurposing audio controls: a control the app does not support is not shown).
 */
const LOCK_SCREEN_CONTROLS = {
  showSeekForward: false,
  showSeekBackward: false,
  showNextTrack: false,
  showPreviousTrack: false,
} as const;

export type ExpoRecitationPlayer = RecitationPlayerPort & {
  /** Shows what plays on the lock screen, or takes it away (null). */
  setNowPlaying(info: NowPlaying | null): void;
};

/**
 * The player of a reciter, on expo-audio (MIT, already in the app for the sounds of the
 * interface, D64). Loaded at first use, like the sounds. Background playback needs the audio
 * session of `recitation-audio-session.ts` and expo-audio's config plugin in app.json.
 */
export function createExpoRecitationPlayer(
  // Loaded at first use, as in features/listening/speech-engine-door.ts. `as`: `require` is
  // untyped; ExpoAudioForRecitations is the subset of expo-audio 58's types that is used.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  loadAudio: () => ExpoAudioForRecitations = () => require('expo-audio') as ExpoAudioForRecitations,
): ExpoRecitationPlayer {
  const player = loadAudio().createAudioPlayer(null, { updateInterval: STATUS_INTERVAL_MS });
  let isOnLockScreen = false;
  return {
    load: (uri) => player.replace({ uri }),
    play: () => player.play(),
    pause: () => player.pause(),
    setRate: (rate) => player.setPlaybackRate(rate),
    onStatus(listener) {
      const subscription = player.addListener('playbackStatusUpdate', (status) => {
        const report: PlayerStatus = {
          positionMs: Math.round(status.currentTime * MS_PER_SECOND),
          durationMs: Math.round(status.duration * MS_PER_SECOND),
          finished: status.didJustFinish,
          ...(status.playing === undefined ? {} : { isPlaying: status.playing }),
          ...(status.error === undefined ? {} : { error: status.error }),
        };
        listener(report);
      });
      return () => subscription.remove();
    },
    setNowPlaying(info) {
      if (info === null) {
        if (isOnLockScreen) player.clearLockScreenControls();
        isOnLockScreen = false;
        return;
      }
      const metadata = { title: info.title, artist: info.artist };
      if (isOnLockScreen) {
        player.updateLockScreenMetadata(metadata);
        return;
      }
      player.setActiveForLockScreen(true, metadata, LOCK_SCREEN_CONTROLS);
      isOnLockScreen = true;
    },
    release: () => {
      if (isOnLockScreen) player.clearLockScreenControls();
      isOnLockScreen = false;
      player.remove();
    },
  };
}
