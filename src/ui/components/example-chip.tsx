import { StyleSheet, View } from 'react-native';

import { radius, spacing } from '../tokens';
import { useColors } from '../use-colors';
import { AppText } from './app-text';

export interface ExampleChipProps {
  /** The word, translated by the screen: « Exemple », « Example », « مثال ». */
  label: string;
  /**
   * What it sits on: a sky or the paper of a page (a friend's card, a friend's page, the page of
   * a group, « Mon code »), where the capsule is white, as the validated mockups draw it on a
   * friend's card; or a card, where it takes the card's inset, as the validated mockup
   * `decouverte-proches` draws it beside « Famille, cette semaine ».
   */
  ground?: 'sky' | 'card';
  testID?: string;
}

/**
 * « Exemple »: the one mark of what is invented (the demonstration's friends, request, group and
 * week; the example khatma). The mark is a word, never a colour alone. VoiceOver reads it where
 * it stands; where it sits beside a name read as one element, that element says it first
 * (`card.exampleLabel`, « Exemple : Mostapha »), and the capsule's own word is not read twice.
 */
export function ExampleChip({ label, ground = 'sky', testID }: ExampleChipProps) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.chip,
        { backgroundColor: ground === 'card' ? colors.inset : colors.exampleChip },
      ]}
      testID={testID}
    >
      <AppText variant="caption" color="dateLabel">
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm - spacing.xs / 2,
    paddingVertical: spacing.xs / 4,
  },
});
