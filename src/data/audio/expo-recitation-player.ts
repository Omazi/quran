import type { PlayerStatus, RecitationPlayerPort } from './listening-session';

/** How often the player reports its position: enough for a word, light on the battery. */
const STATUS_INTERVAL_MS = 100;
const MS_PER_SECOND = 1000;

/** The part of an expo-audio player that is used. */
interface ExpoPlayer {
  replace(source: { uri: string }): void;
  play(): void;
  pause(): void;
  remove(): void;
  addListener(
    event: 'playbackStatusUpdate',
    listener: (status: { currentTime: number; duration: number; didJustFinish: boolean }) => void,
  ): { remove(): void };
}

/** The part of expo-audio that is used (what a test or the web replaces). */
export interface ExpoAudioForRecitations {
  createAudioPlayer(source: null, options: { updateInterval: number }): ExpoPlayer;
}

/**
 * The player of a reciter, on expo-audio (MIT, already in the app for the sounds of the
 * interface, D64). Loaded at first use, like the sounds.
 *
 * Not wired and not tried on a phone (D102). Before the screens: the audio session must be
 * shared with the microphone module (D64: two masters of the session), playback in the
 * background needs expo-audio's config plugin in app.json, and the lock screen its metadata.
 */
export function createExpoRecitationPlayer(
  // Loaded at first use, as in features/listening/speech-engine-door.ts. `as`: `require` is
  // untyped; ExpoAudioForRecitations is the subset of expo-audio 58's types that is used.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  loadAudio: () => ExpoAudioForRecitations = () => require('expo-audio') as ExpoAudioForRecitations,
): RecitationPlayerPort {
  const player = loadAudio().createAudioPlayer(null, { updateInterval: STATUS_INTERVAL_MS });
  return {
    load: (uri) => player.replace({ uri }),
    play: () => player.play(),
    pause: () => player.pause(),
    onStatus(listener) {
      const subscription = player.addListener('playbackStatusUpdate', (status) => {
        const report: PlayerStatus = {
          positionMs: Math.round(status.currentTime * MS_PER_SECOND),
          durationMs: Math.round(status.duration * MS_PER_SECOND),
          finished: status.didJustFinish,
        };
        listener(report);
      });
      return () => subscription.remove();
    },
    release: () => player.remove(),
  };
}
