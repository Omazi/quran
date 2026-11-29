import { useEffect } from 'react';

import { preloadVoiceModel } from '@/data/speech';
import { noteNative } from '@/features/diagnostics';

/** How long after the screen comes in front the model starts loading: its first frames come first. */
const PRELOAD_DELAY_MS = 1500;

let asked = false;

/** Forgets that the model was asked for in this session (tests; the unload policy, D57). */
export function forgetVoiceModelPreload(): void {
  asked = false;
}

/**
 * Loads the voice model shortly after a screen from which the person can listen comes in front,
 * the first time in this session (D49; not from the home screen since D52): the listening then
 * starts without waiting for the model. Once per session; nothing on a build without the voice.
 *
 * `isFocused` is the screen's own focus, not its being mounted (D57): the system tab bar mounts
 * every tab together, so a tab's effects run behind the home. Mounted alone, the Quran tab loaded
 * ~290 MB of Whisper under the living garden (iPhone 13 closure of 29 November 2026).
 */
export function usePreloadVoiceModel(
  isFocused: boolean,
  preload: () => Promise<void> = preloadVoiceModel,
): void {
  useEffect(() => {
    if (asked || !isFocused) return undefined;
    const timer = setTimeout(() => {
      if (asked) return;
      asked = true;
      // In the journal of the session (D52): a native crash or a memory kill during the load
      // shows "loading" as the last step.
      noteNative('voice model: loading');
      void preload().then(() => noteNative('voice model: load finished (ready or failed)'));
    }, PRELOAD_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isFocused, preload]);
}
