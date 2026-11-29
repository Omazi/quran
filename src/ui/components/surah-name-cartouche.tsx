import { StyleSheet, Text, View } from 'react-native';

import { centredLine, inkMetrics } from '../ink-centre';
import { fontFamily, layout, pieceSizes, radius } from '../tokens';
import { useColors } from '../use-colors';

export interface SurahNameCartoucheProps {
  /** The surah's Arabic name exactly as the data layer gives it ("الكهف"). */
  name: string;
  /** `medium` beside the surah's name on the sheet; `small` atop a page. */
  size?: 'medium' | 'small';
  testID?: string;
}

/**
 * A surah's Arabic name in its cartouche ("Comprendre ce passage", maquette du 28 novembre 2026,
 * `.cart`): the name in gold, in the title font of Arabic names, inside two thin gold capsules,
 * the inner one fainter, as the reader frames a surah where it begins. The name is centred by its
 * letters, not by its font's box (`centredLine`): Amiri keeps more room under its letters than
 * above. It follows the person's text size (typography.md › Supporting Dynamic Type): the frame
 * grows with the name. Decorative for screen readers: the name beside it says the same.
 */
export function SurahNameCartouche({ name, size = 'medium', testID }: SurahNameCartoucheProps) {
  const colors = useColors();
  const shape = pieceSizes.cartouche[size];
  const line = centredLine(inkMetrics.quranTitle, shape.fontSize, shape.height);
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      testID={testID}
      style={[
        styles.frame,
        {
          minWidth: shape.minWidth,
          minHeight: shape.height,
          paddingHorizontal: shape.paddingHorizontal,
        },
      ]}
    >
      <View pointerEvents="none" style={[styles.outer, { borderColor: colors.ornamentLine }]} />
      <View pointerEvents="none" style={[styles.inner, { borderColor: colors.ornamentLine }]} />
      <Text
        dynamicTypeRamp="title2"
        numberOfLines={1}
        style={[
          styles.name,
          {
            fontSize: shape.fontSize,
            lineHeight: line.lineHeight,
            transform: [{ translateY: line.translateY }],
            color: colors.ornament,
          },
        ]}
      >
        {name}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    direction: 'rtl',
    flexShrink: 0,
  },
  outer: {
    ...StyleSheet.absoluteFill,
    borderWidth: layout.outlineWidth,
    borderRadius: radius.full,
  },
  inner: {
    position: 'absolute',
    top: pieceSizes.cartouche.innerInset,
    bottom: pieceSizes.cartouche.innerInset,
    start: pieceSizes.cartouche.innerInset,
    end: pieceSizes.cartouche.innerInset,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.full,
    opacity: pieceSizes.cartouche.innerRuleOpacity,
  },
  name: { fontFamily: fontFamily.quranTitle, includeFontPadding: false, textAlign: 'center' },
});
