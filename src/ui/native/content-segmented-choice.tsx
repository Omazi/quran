import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '../components/app-text';
import { layout, radius, spacing, stateOpacity } from '../tokens';
import { useColors } from '../use-colors';
import { assertSegmentedChoice } from './segmented-choice-validation';
import type { SegmentedChoiceProps } from './types';

/**
 * A segmented row whose segments are each as wide as their words (`fit="content"`), the free room
 * shared out evenly. The system's segmented control gives every segment the same width and cuts
 * what does not fit (« À mon ryth… »); `typography.md › Supporting Dynamic Type` asks that text
 * never be truncated. Drawn like the system's control (an inset track, a raised thumb under the
 * chosen segment), the selection told by the thumb and the heavier word, not by colour alone
 * (`accessibility.md › Vision`). A radio group for screen readers. Deviation logged in D105.
 */
export function ContentSegmentedChoice<Value extends string>({
  label,
  options,
  value,
  onChange,
  testID,
}: SegmentedChoiceProps<Value>) {
  assertSegmentedChoice({ options, value });
  const colors = useColors();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      testID={testID}
      style={[styles.track, { backgroundColor: colors.inset }]}
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked: isSelected }}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.segment,
              isSelected && { backgroundColor: colors.card },
              pressed && styles.pressed,
            ]}
          >
            <AppText
              variant={isSelected ? 'subheadEmphasized' : 'subhead'}
              color={isSelected ? 'heading' : 'muted'}
              align="center"
            >
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: spacing.s1,
    borderRadius: radius.s,
  },
  segment: {
    // The width of the words, then an equal share of what is left; never shrunk below the words.
    flexBasis: 'auto',
    flexGrow: 1,
    flexShrink: 0,
    minHeight: layout.touchTarget,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.s,
  },
  pressed: { opacity: stateOpacity.pressed },
});
