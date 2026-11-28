import { useEffect } from 'react';

import { preloadVoiceModel } from '@/data/speech';
import { noteNative } from '@/features/diagnostics';

/** How long after the screen appears the model starts loading: its first frames come first. */
const PRELOAD_DELAY_MS = 1500;

let asked = false;

/**
 * Loads the voice model shortly after a screen from which the person can listen appears, the
 * first time in this session (D49; not from the home screen since D52): the listening then starts without waiting for the model.
 * Once per session; nothing on a build without the voice.
 */
export function usePreloadVoiceModel(preload: () => Promise<void> = preloadVoiceModel): void {
  useEffect(() => {
    if (asked) return;
    const timer = setTimeout(() => {
      if (asked) return;
      asked = true;
      // In the journal of the session (D52): a native crash or a memory kill during the load
      // shows "loading" as the last step.
      noteNative('voice model: loading');
      void preload().then(() => noteNative('voice model: load finished (ready or failed)'));
    }, PRELOAD_DELAY_MS);
    return () => clearTimeout(timer);
  }, [preload]);
}
