import { View } from 'react-native';

import { useRecognizeTabFallback } from '@/features/listening/use-recognize-tab';

/**
 * The rosette of the tab bar (D89): not a section but the door to « Reconnaître ». The tab bar
 * never shows this screen (its trigger cannot be selected, `src/app/(tabs)/_layout.tsx`); should
 * it be shown all the same, it hands over to the listening at once.
 */
export default function RecognizeTab() {
  useRecognizeTabFallback();
  return <View />;
}
