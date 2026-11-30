import { router, useIsFocused } from 'expo-router';
import { useEffect } from 'react';

import { useOpenRecognition } from './use-open-recognition';

/**
 * The rosette of the tab bar (D89) is a door, not a section: tapping it opens « Reconnaître »
 * (`/listening`, the microphone starting at once) over the tab that was there. The tab bar keeps it
 * from being selected (`disabled`) and the layout opens the listening on the press.
 *
 * Should the tab be selected all the same (a link to its address, a system that ignores the
 * prevention), this is the safe way out: the garden comes back under it and the listening opens,
 * so that nobody ever lands on an empty tab.
 */
export function useRecognizeTabFallback(): void {
  const isFocused = useIsFocused();
  const openRecognition = useOpenRecognition();
  useEffect(() => {
    if (!isFocused) return;
    router.navigate('/');
    openRecognition();
  }, [isFocused, openRecognition]);
}
