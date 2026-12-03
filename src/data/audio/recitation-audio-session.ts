/**
 * The audio session while a reciter is heard (playing-audio.md › Best practices: choose an audio
 * category that fits the way the app uses sound). A recitation is « Playback »: sound people chose
 * to hear, played with the Ring/Silent switch on silent, in the background and on the lock screen;
 * it does not mix (the person's music pauses, as for an audiobook), which the lock screen of
 * expo-audio also needs. When the recitation stops, the session goes back to the « ambient » of
 * the interface sounds (src/data/feedback, D64), and the other apps are told they may play again
 * (› Let other apps know when your app finishes playing temporary audio). expo-audio's playlist
 * (D103, finishings of 3 December) never lets the session go by itself: the release deactivates it
 * while it is still the recitation's (« do not mix », so iOS adds `notifyOthersOnDeactivation`),
 * then sets the interface's session and turns it back on, unless the microphone holds it (D64).
 */

/** The part of expo-audio's `setAudioModeAsync` used here (expo-audio 58, `AudioMode`). */
export interface AudioModeForRecitations {
  readonly playsInSilentMode: boolean;
  readonly interruptionMode: 'mixWithOthers' | 'doNotMix';
  readonly allowsRecording: boolean;
  readonly shouldPlayInBackground: boolean;
}

export interface ExpoAudioModeModule {
  setAudioModeAsync(mode: AudioModeForRecitations): Promise<void>;
  setIsAudioActiveAsync?(active: boolean): Promise<void>;
}

export const RECITATION_AUDIO_MODE: AudioModeForRecitations = {
  playsInSilentMode: true,
  interruptionMode: 'doNotMix',
  allowsRecording: false,
  shouldPlayInBackground: true,
};

/** The interface sounds' own session (`createExpoSounds().configureSession`). */
export const INTERFACE_AUDIO_MODE: AudioModeForRecitations = {
  playsInSilentMode: false,
  interruptionMode: 'mixWithOthers',
  allowsRecording: false,
  shouldPlayInBackground: false,
};

export interface RecitationAudioSession {
  /** Takes the session for the recitation, before the first sound. */
  claim(): Promise<void>;
  /**
   * Gives it back to the interface sounds; `notifyOthers` (default true) first tells the other
   * apps they may play again. False when the microphone has just taken the session (D64).
   */
  release(options?: { readonly notifyOthers?: boolean }): Promise<void>;
}

export function createRecitationAudioSession(
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  loadAudio: () => ExpoAudioModeModule = () => require('expo-audio') as ExpoAudioModeModule,
): RecitationAudioSession {
  let isClaimed = false;
  const apply = async (mode: AudioModeForRecitations) => {
    try {
      await loadAudio().setAudioModeAsync(mode);
    } catch {
      // The session stays as it was: the voice may stop with the silent switch, not break.
    }
  };
  const setActive = async (active: boolean) => {
    try {
      await loadAudio().setIsAudioActiveAsync?.(active);
    } catch {
      // Busy (a sound still playing): the session stays on; the other apps are not told.
    }
  };
  return {
    async claim() {
      if (isClaimed) return;
      isClaimed = true;
      await apply(RECITATION_AUDIO_MODE);
    },
    async release({ notifyOthers = true } = {}) {
      if (!isClaimed) return;
      isClaimed = false;
      if (!notifyOthers) {
        await apply(INTERFACE_AUDIO_MODE);
        return;
      }
      await setActive(false);
      await apply(INTERFACE_AUDIO_MODE);
      await setActive(true);
    },
  };
}
