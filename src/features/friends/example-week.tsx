import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { DEMO_SIGNED_IN_USER, demoGroupWeek } from '@/data/social';
import { useGenderedTranslation } from '@/features/gender';
import { useToday } from '@/features/home';
import { AppText, ExampleChip, spacing } from '@/ui';

import { demoNaming } from './demo-names';
import type { LeaderboardLine } from './friends-model';
import { LeaderboardCard } from './leaderboard-card';
import { useOwnReadings } from './own-readings';

/**
 * « Famille, cette semaine », « Exemple »: what the Proches tab promises, shown before there is
 * anyone (D114; mockup `decouverte-proches`). One demonstration, the same everywhere (D121): it is
 * this week of the demonstration's group « Famille », its people and their pages, and mine are the
 * pages I really read for the first time, from the phone, as in the group's page and the Profile.
 * Invented, so it is marked « Exemple » and goes away with the first real friend. The title and its
 * mark are one heading for VoiceOver, which hears that it is an example (the mark is never colour
 * alone: it is a word); each row is one sentence, as in a group.
 */
export function ExampleWeek() {
  const { t } = useGenderedTranslation('friends');
  const today = useToday();
  const own = useOwnReadings();
  const title = t('invitation.exampleWeek', { name: t('invitation.exampleGroup') });
  const lines = useMemo((): readonly LeaderboardLine[] => {
    const naming = demoNaming((key) => t(key));
    return demoGroupWeek(today, own).map((entry) => {
      const isMe = entry.userId === DEMO_SIGNED_IN_USER;
      return {
        userId: entry.userId,
        name: isMe ? t('invitation.me') : naming.person(entry.userId, entry.displayName),
        rank: entry.rank,
        newPages: entry.newPages,
        isMe,
      };
    });
  }, [today, own, t]);
  return (
    <LeaderboardCard
      lines={lines}
      nameOf={(line) => line.name}
      lineTestID={(line) => `friends-example-line-${line.userId}`}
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
          <ExampleChip label={t('card.example')} ground="card" />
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
});
