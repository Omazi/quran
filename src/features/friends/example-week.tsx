import { StyleSheet, View } from 'react-native';

import { useGenderedTranslation } from '@/features/gender';
import { AppText, radius, spacing, useColors } from '@/ui';

import type { LeaderboardLine } from './friends-model';
import { LeaderboardCard } from './leaderboard-card';

/**
 * The week of an invented group (mockup `decouverte-proches`): three people and their pages, the
 * second being the person themselves. Invented, so it is marked « Exemple » and goes away with
 * the first real friend (D114). Names are those of the demonstration's people; pages are whole
 * numbers, in order, so the thread of each row measures against the first.
 */
const EXAMPLE_PEOPLE = [
  { userId: 'example-first', name: 'Mostapha', newPages: 41, isMe: false },
  { userId: 'example-me', name: null, newPages: 23, isMe: true },
  { userId: 'example-third', name: 'Taghread', newPages: 18, isMe: false },
] as const;

/**
 * « Famille, cette semaine », « Exemple »: what the Proches tab promises, shown before there is
 * anyone (D114). The title and its mark are one heading for VoiceOver, which hears that it is an
 * example (the mark is never colour alone: it is a word); each row is one sentence, as in a group.
 */
export function ExampleWeek() {
  const { t } = useGenderedTranslation('friends');
  const colors = useColors();
  const title = t('invitation.exampleWeek', { name: t('invitation.exampleGroup') });
  const lines: readonly LeaderboardLine[] = EXAMPLE_PEOPLE.map((person, index) => ({
    userId: person.userId,
    name: person.name ?? t('invitation.me'),
    rank: index + 1,
    newPages: person.newPages,
    isMe: person.isMe,
  }));
  return (
    <LeaderboardCard
      lines={lines}
      nameOf={(line) => line.name}
      lineTestID={(line) => `friends-example-line-${line.rank}`}
      testID="friends-example-week"
      header={
        <View
          accessible
          accessibilityRole="header"
          accessibilityLabel={t('card.exampleLabel', { label: title })}
          style={styles.header}
          testID="friends-example-week-title"
        >
          <AppText variant="headline" color="heading" style={styles.title}>
            {title}
          </AppText>
          <View style={[styles.chip, { backgroundColor: colors.exampleChip }]}>
            <AppText variant="caption" color="dateLabel">
              {t('card.example')}
            </AppText>
          </View>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  title: { flexShrink: 1 },
  chip: {
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm - spacing.xs / 2,
    paddingVertical: spacing.xs / 4,
  },
});
