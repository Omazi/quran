import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { LeaderboardPeriod } from '@/domain/social';
import { mixHex } from '@/features/garden';
import { useGenderedTranslation } from '@/features/gender';
import {
  ActionButton,
  AppText,
  Avatar,
  Card,
  friendShapes,
  layout,
  ProgressThread,
  radius,
  SegmentedChoice,
  spacing,
  useColors,
  useColorValues,
  type IconSymbol,
} from '@/ui';

import { avatarIndexOf, initialOf } from './friend-avatar';
import { FriendsPage, FriendsRow, FriendsSeparator, FriendsTextField } from './friends-kit';
import type { GroupModel } from './friends-model';
import type { ShownRefusal } from './refusal';
import type { GroupActions } from './use-friends';

export interface GroupScreenProps {
  model: GroupModel;
  refusal: ShownRefusal | null;
  actions: GroupActions;
}

const PLUS: IconSymbol = { ios: 'plus', android: 'add' };

/**
 * A group, award redesign (ui-award `group`, approved on 30 November 2026; D94): its name large in
 * the titles' serif, how many members, « Exemple » in the demonstration; the period, the system's
 * segmented control above what it changes (segmented-controls.md › Best practices); the week's
 * leaderboard in threads of water (« Le fil d'eau », D88: one gesture for every progress), one row
 * per member: the rank, the initial, the name and the pages, the thread under them, measured
 * against the first; my row tinted and « (toi) » in words (never colour alone). No medal, no
 * podium (Gentler Streak). « Ajouter au groupe » at the end opens the friends I can add, with
 * what members see; a group of one opens it at once.
 */
export function GroupScreen({ model, refusal, actions }: GroupScreenProps) {
  const { t, i18n } = useGenderedTranslation('friends');
  const colors = useColors();
  const values = useColorValues();
  const [isAdding, setAdding] = useState(false);
  const periods: readonly { value: LeaderboardPeriod['kind']; label: string }[] = [
    { value: 'week', label: t('group.week') },
    { value: 'month', label: t('group.month') },
  ];
  const most = Math.max(1, ...model.leaderboard.map((line) => line.newPages));
  const number = (value: number) => new Intl.NumberFormat(i18n.language).format(value);
  const showsAdding = isAdding || model.leaderboard.length <= 1;
  return (
    <FriendsPage isUnderBar testID="group">
      <View style={styles.head}>
        <View style={styles.titleRow}>
          <AppText
            variant="largeTitle"
            color="heading"
            accessibilityRole="header"
            style={styles.title}
          >
            {model.name}
          </AppText>
          {model.isDemonstration ? (
            <View style={[styles.example, { backgroundColor: colors.exampleChip }]}>
              <AppText variant="caption" color="dateLabel">
                {t('card.example')}
              </AppText>
            </View>
          ) : null}
        </View>
        <AppText variant="subhead" color="muted">
          {t('list.members', { count: model.leaderboard.length })}
        </AppText>
      </View>
      <SegmentedChoice
        label={t('group.period')}
        options={periods}
        value={model.period}
        onChange={actions.changePeriod}
        testID="group-period"
      />
      <View style={styles.part}>
        <Card padding="sm" contentGap="none" style={styles.board}>
          {model.leaderboard.map((line, index) => {
            const pages = t('group.pages', { count: line.newPages });
            const name = line.isMe ? t('group.meName', { name: line.name }) : line.name;
            return (
              <View
                key={line.userId}
                accessible
                accessibilityLabel={`${t('group.rank', { rank: line.rank, name })}, ${pages}`}
                style={[
                  styles.line,
                  line.isMe && { backgroundColor: mixHex(values.card, values.waterFill, ME_TINT) },
                ]}
                testID={`group-line-${line.userId}`}
              >
                {index === 0 ? null : (
                  <View style={[styles.lineRule, { backgroundColor: colors.hairlineStrong }]} />
                )}
                <AppText variant="title3" color="muted" align="center" style={styles.rank}>
                  {number(line.rank)}
                </AppText>
                <Avatar
                  content={{ initial: initialOf(line.name) }}
                  color={avatarIndexOf(line.userId)}
                  size="medium"
                />
                <View style={styles.lineWords}>
                  <View style={styles.nameRow}>
                    <AppText variant="headline" color="heading" style={styles.name}>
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
        <AppText variant="footnote" color="muted" style={styles.note}>
          {model.period === 'week' ? t('group.weekNote') : t('group.monthNote')}
        </AppText>
      </View>

      {showsAdding ? (
        <Card contentGap="md" style={styles.list} testID="group-add">
          <AppText variant="subheadEmphasized" color="actionTint" accessibilityRole="header">
            {t('group.addTitle')}
          </AppText>
          {model.friendsToAdd.length === 0 ? (
            <AppText variant="subhead" color="muted" testID="group-no-one-to-add">
              {t('group.noOneToAdd')}
            </AppText>
          ) : (
            model.friendsToAdd.map((friend, index) => (
              <View key={friend.userId}>
                {index === 0 ? null : <FriendsSeparator />}
                <FriendsRow
                  label={friend.name}
                  leading={
                    <Avatar
                      content={{ initial: initialOf(friend.name) }}
                      color={avatarIndexOf(friend.userId)}
                      size="small"
                    />
                  }
                  trailing={
                    <ActionButton
                      variant="plain"
                      fullWidth={false}
                      label={t('group.addShort')}
                      accessibilityLabel={t('group.add', { name: friend.name })}
                      onPress={() => actions.addMember(friend.userId)}
                      testID={`group-add-${friend.userId}`}
                    />
                  }
                />
              </View>
            ))
          )}
          {refusal === null ? null : (
            <AppText variant="footnote" color="muted">
              {t(`refusals.${refusal}`)}
            </AppText>
          )}
          <AppText variant="footnote" color="muted">
            {t('group.addNote')}
          </AppText>
        </Card>
      ) : (
        <View style={styles.fill}>
          <ActionButton
            variant="tonal"
            symbol={PLUS}
            label={t('group.addTitle')}
            onPress={() => setAdding(true)}
            testID="group-add-open"
          />
        </View>
      )}
    </FriendsPage>
  );
}

/** My row is washed with 9 % of the water (`.lead.me`). */
const ME_TINT = 0.09;

export interface NewGroupScreenProps {
  model: {
    readonly isDemonstration: boolean;
    readonly name: string;
    readonly refusal: ShownRefusal | null;
    readonly isBusy: boolean;
  };
  actions: { changeName(text: string): void; create(): void };
}

/**
 * A new group: one field for its name, with a hint, and one button that says what it does
 * (text-fields.md › Best practices; buttons.md › Content), the green capsule of the mockups. The
 * name follows the rules of a display name (rule 8); a refusal is said under the field.
 */
export function NewGroupScreen({ model, actions }: NewGroupScreenProps) {
  const { t } = useGenderedTranslation('friends');
  return (
    <FriendsPage isUnderBar testID="new-group">
      <Card contentGap="md">
        <AppText variant="subheadEmphasized" color="actionTint">
          {t('newGroup.nameField')}
        </AppText>
        <FriendsTextField
          label={t('newGroup.nameField')}
          placeholder={t('newGroup.namePlaceholder')}
          value={model.name}
          onChange={actions.changeName}
          kind="name"
          onSubmit={actions.create}
          testID="new-group-name"
        />
        {model.refusal === null ? null : (
          <AppText variant="footnote" color="muted">
            {t(`refusals.${model.refusal}`)}
          </AppText>
        )}
        <AppText variant="footnote" color="muted">
          {t('newGroup.note')}
        </AppText>
      </Card>
      <ActionButton
        variant="filled"
        label={t('newGroup.create')}
        onPress={actions.create}
        disabled={model.isBusy || model.name.trim() === ''}
        testID="new-group-create"
      />
    </FriendsPage>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  fill: { flexGrow: 1, justifyContent: 'flex-end' },
  head: { gap: spacing.xs / 2, marginTop: spacing.sm },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: spacing.sm,
  },
  title: { flexShrink: 1 },
  example: {
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm - spacing.xs / 2,
    paddingVertical: spacing.xs / 4,
  },
  part: { gap: spacing.sm },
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
  note: { paddingHorizontal: spacing.xs },
});
