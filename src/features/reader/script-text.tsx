import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent, type TextLayoutEvent } from 'react-native';

import type { ReaderScript } from '@/store';
import { useColors, useQuranInkRoom } from '@/ui';

import { scriptTextStyle } from './script-fonts';

export interface ScriptTextProps {
  script: ReaderScript;
  textSize: number;
  lineHeight: number;
  /** `auto`: the paragraph's own direction, the right edge for Arabic in every interface. */
  align: 'center' | 'justify' | 'auto';
  children: ReactNode;
  testID: string;
  onLayout?: (event: LayoutChangeEvent) => void;
  /** The lines as laid out: where a marker of the margin falls (D95). */
  onTextLayout?: (event: TextLayoutEvent) => void;
}

/**
 * Quran text in the font of its script and nothing else (spec, "Exigence absolue"). It follows the
 * person's text size through the Title 1 ramp (typography.md › Supporting Dynamic Type), times the
 * reader's own factor; it reads right to left whatever the interface, and VoiceOver reads it in
 * Arabic.
 */
export function ScriptText({
  script,
  textSize,
  lineHeight,
  align,
  children,
  testID,
  onLayout,
  onTextLayout,
}: ScriptTextProps) {
  const colors = useColors();
  const { fontFamily, ramp } = scriptTextStyle(script);
  // Room for the signs of the Quran font over the first line and under the last: the box that is
  // measured (the view around the text) keeps its size.
  const room = useQuranInkRoom(textSize, lineHeight);
  return (
    <View style={styles.rightToLeft} onLayout={onLayout} testID={`${testID}-box`}>
      <Text
        accessibilityLanguage="ar"
        dynamicTypeRamp={ramp}
        onTextLayout={onTextLayout}
        testID={testID}
        style={[
          styles.text,
          { fontFamily, fontSize: textSize, lineHeight, color: colors.ink, textAlign: align },
          script === 'uthmani' ? room : null,
        ]}
      >
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  rightToLeft: { direction: 'rtl' },
  text: { writingDirection: 'rtl' },
});
