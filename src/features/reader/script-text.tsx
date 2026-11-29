import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import type { ReaderScript } from '@/store';
import { useColors } from '@/ui';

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
}: ScriptTextProps) {
  const colors = useColors();
  const { fontFamily, ramp } = scriptTextStyle(script);
  return (
    <View style={styles.rightToLeft} onLayout={onLayout} testID={`${testID}-box`}>
      <Text
        accessibilityLanguage="ar"
        dynamicTypeRamp={ramp}
        testID={testID}
        style={[
          styles.text,
          { fontFamily, fontSize: textSize, lineHeight, color: colors.ink, textAlign: align },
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
