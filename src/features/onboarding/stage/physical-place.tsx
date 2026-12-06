import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

/**
 * A piece of the stage placed where the layout says, measured from the screen's left edge in both
 * writing directions (D122). The layouts mirror their places once for right to left
 * (`friendsLayout`, `archipelagoLayout`); `left` would be mirrored a second time by React Native
 * (its gardens came back to their French places, under labels mirrored once). So the piece sits
 * in a row as wide as the screen, the same box in both directions, centred in it and moved by a
 * translation, which is never mirrored: the way the labels were already set.
 */
export function PhysicalPlace({
  centre,
  top,
  height,
  stageWidth,
  testID,
  children,
}: {
  /** The middle of the piece, in points from the screen's left edge. */
  centre: number;
  top: number;
  /** Its height, or none for a piece as tall as its content. */
  height?: number;
  stageWidth: number;
  testID?: string;
  children: ReactNode;
}) {
  return (
    <View
      style={[
        styles.row,
        { top, height, width: stageWidth, transform: [{ translateX: centre - stageWidth / 2 }] },
      ]}
      pointerEvents="none"
      testID={testID === undefined ? undefined : `${testID}-row`}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { position: 'absolute', left: 0, alignItems: 'center' },
});
