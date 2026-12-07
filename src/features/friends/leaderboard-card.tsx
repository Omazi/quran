import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useGenderedTranslation } from '@/features/gender';
import {
  AppText,
  Avatar,
  Card,
  friendShapes,
  layout,
  ProgressThread,
  spacing,
  useColors,
  type IconSymbol,
} from '@/ui';

import { avatarIndexOf, initialOf } from './friend-avatar';
import type { LeaderboardLine } from './friends-model';

/**
 * Me: the leaf pastille with a person's silhouette, my name in green (validated mockup
 * `decouverte-proches`, review of 6 December 2026, bug 8): the same in the example week and in a
 * group's page, never an initial in a friend's colour.
 */
const ME_SYMBOL: IconSymbol = { ios: 'person', android: 'person' };

export interface LeaderboardCardProps {
  readonly lines: readonly LeaderboardLine[];
  /** The name as shown: mine says « (toi) » in words, never by colour alone. */
  readonly nameOf: (line: LeaderboardLine) => string;
  readonly lineTestID: (line: LeaderboardLine) => string;
  /** What heads the card, inside it (the example week says whose week it is). */
  readonly header?: ReactNode;
  readonly testID?: string;
}

/**
 * The week's leaderboard in threads of water (ui-award `group`, « Le fil d'eau », D88: one gesture
 * for every progress), one row per member: the rank, the initial, the name and the pages, the
 * thread under them, measured against the first; me in the leaf green, with a silhouette (D121). No medal, no podium (Gentler
 * Streak). Each row is one sentence for VoiceOver. Shared by a group's page and by the example
 * week of the Proches invitation (D114), so that the example looks like what it promises.
 */
export function LeaderboardCard({
  lines,
  nameOf,
  lineTestID,
  header,
  testID,
}: LeaderboardCardProps) {
  const { t, i18n } = useGenderedTranslation('friends');
  const colors = useColors();
  const most = Math.max(1, ...lines.map((line) => line.newPages));
  // Western digits in every language, as the rest of the app (D129).
  const number = (value: number) =>
    new Intl.NumberFormat(`${i18n.language}-u-nu-latn`).format(value);
  return (
    <Card padding="sm" contentGap="none" style={styles.board} testID={testID}>
      {header}
      {lines.map((line, index) => {
        const pages = t('group.pages', { count: line.newPages });
        const name = nameOf(line);
        return (
          <View
            key={line.userId}
            accessible
            accessibilityLabel={`${t('group.rank', { rank: line.rank, name })}, ${pages}`}
            style={styles.line}
            testID={lineTestID(line)}
          >
            {index === 0 && header === undefined ? null : (
              <View style={[styles.lineRule, { backgroundColor: colors.hairlineStrong }]} />
            )}
            <AppText variant="title3" color="muted" align="center" style={styles.rank}>
              {number(line.rank)}
            </AppText>
            {line.isMe ? (
              <Avatar
                content={{ symbol: ME_SYMBOL }}
                color="self"
                size="medium"
                testID="leaderboard-me-pastille"
              />
            ) : (
              <Avatar
                content={{ initial: initialOf(line.name) }}
                color={avatarIndexOf(line.userId)}
                size="medium"
              />
            )}
            <View style={styles.lineWords}>
              <View style={styles.nameRow}>
                <AppText
                  variant="headline"
                  color={line.isMe ? 'actionTint' : 'heading'}
                  style={styles.name}
                >
                  {name}
                </AppText>
                <AppText variant="subhead" color="muted">
                  {pages}
                </AppText>
              </View>
              <ProgressThread
                value={{ kind: 'continuous', progress: line.newPages / most }}
                weight="thin"
                isGoldWhenComplete={false}
                accessibilityLabel={name}
                accessibilityValue={pages}
              />
            </View>
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  board: { paddingHorizontal: spacing.none, paddingVertical: spacing.none, overflow: 'hidden' },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: layout.controlGap,
    minHeight: layout.touchTarget,
    paddingVertical: layout.controlGap,
    paddingHorizontal: spacing.md,
  },
  // The line between two rows starts after the rank (`.lead + .lead::before`).
  lineRule: {
    position: 'absolute',
    top: 0,
    start: spacing.md + friendShapes.index.width + layout.controlGap,
    end: 0,
    height: StyleSheet.hairlineWidth,
  },
  rank: { minWidth: friendShapes.index.width + spacing.xs },
  lineWords: { flex: 1, gap: spacing.sm },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: spacing.sm,
  },
  name: { flexShrink: 1 },
});
