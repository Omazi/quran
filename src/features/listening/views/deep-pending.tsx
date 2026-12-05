import { StyleSheet, View } from 'react-native';

import { AppearanceScope, useColors } from '@/ui';

/**
 * The deep water's colour alone, while the device says whether « Reconnaître » was opened before
 * (a few milliseconds): the screen that comes next is on the same ground, so nothing flashes, and
 * the microphone is not touched until the screen knows how it opens (D114).
 */
export function DeepPending() {
  return (
    <AppearanceScope appearance="dark">
      <DeepGround />
    </AppearanceScope>
  );
}

function DeepGround() {
  const colors = useColors();
  return (
    <View style={[styles.ground, { backgroundColor: colors.deep }]} testID="listening-pending" />
  );
}

const styles = StyleSheet.create({ ground: { flex: 1 } });
