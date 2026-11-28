import { StyleSheet, View } from 'react-native';

import { useGenderedTranslation } from '@/features/gender';
import type { Invite } from '@/domain/social';
import {
  ActionButton,
  AppText,
  Avatar,
  Card,
  Icon,
  SectionHeader,
  layout,
  spacing,
  type ActionButtonVariant,
  type IconSymbol,
} from '@/ui';

import { avatarIndexOf, initialOf } from './friend-avatar';
import { FriendGardenRows } from './friend-garden-rows';
import { FriendsButtonPair, FriendsPage, FriendsRow, FriendsSeparator } from './friends-kit';
import type { FriendsModel } from './friends-model';
import type { ShownRefusal } from './refusal';
import type { SocialNotice } from './social-store';
import type { FriendsListActions } from './use-friends';

const QR_SYMBOL: IconSymbol = { ios: 'qrcode', android: 'qr_code_2' };
const GROUP_SYMBOL: IconSymbol = { ios: 'person.3', android: 'groups' };
const PLUS_SYMBOL: IconSymbol = { ios: 'plus', android: 'add' };

/**
 * "Keep the number of prominent buttons to one or two per view" (buttons.md › Style): beyond two
 * requests, "Accepter" takes the soft style and "Refuser" the outlined one.
 */
const MOST_PROMINENT_REQUESTS = 2;

export interface FriendsListScreenProps {
  model: FriendsModel;
  refusal: ShownRefusal | null;
  actions: FriendsListActions;
  /** My invitation, null while it is being made. */
  invite: Invite | null;
  /** Why the demonstration shows in a build that wanted real friends (one calm line). */
  notice?: SocialNotice | null;
}

/**
 * The Proches tab: "how are my friends' gardens, and who is waiting for me?"
 *
 * v3 (award review, approved by the owner on 28 November 2026): their gardens first, one row
 * each, with no column of streaks, and « Envoyer de l'eau » on a garden that waits for water;
 * then the requests and the groups; one line « Inviter un proche » at the end, which rises to the
 * top as the empty state when there is no one yet. What follows is the earlier description, kept
 * for what did not change.
 *
 * As the owner validated it without an account (maquettes 2026-11-26, "friends"): a serif title
 * on the warm sky, then white cards on the page's cream. First the card "Ajoute tes proches",
 * the ways to add someone (scanning their QR code, showing mine) and my code to share, because a
 * tab without friends starts there; then the requests waiting for an answer, the gardens (the
 * cards of "Jardins voisins", marked "Exemple" while they are the demonstration's), then the
 * groups (layout.md › Visual hierarchy). No search by name: the owner adds by code and QR code
 * only. The demonstration is said in the first card, beside the code it concerns: discreet, but
 * never hidden (docs/specs/social.md, section 4), and here only.
 *
 * A request is the person, then the answer on one row: "Accepter" and "Refuser" side by side at
 * the same size, the preferred one in the stronger style (buttons.md › Style).
 */
export function FriendsListScreen({
  model,
  refusal,
  actions,
  invite,
  notice = null,
}: FriendsListScreenProps) {
  const { t } = useGenderedTranslation('friends');
  const fewRequests = model.requests.length <= MOST_PROMINENT_REQUESTS;
  const acceptKind: ActionButtonVariant = fewRequests ? 'filled' : 'tonal';
  const declineKind: ActionButtonVariant = fewRequests ? 'tonal' : 'outline';
  return (
    <FriendsPage testID="friends-list">
      <View style={styles.title}>
        <AppText variant="largeTitle" color="heading">
          {t('title')}
        </AppText>
      </View>

      {model.friends.length === 0 ? (
        // No one yet: the invitation is the empty state, at the top (plan 1.7).
        <InviteLine
          title={t('list.noFriends')}
          text={t('list.noFriendsNote')}
          onPress={actions.addFriend}
          testID="friends-empty"
        />
      ) : (
        <View style={styles.part}>
          <FriendGardenRows
            cards={model.friends}
            areExamples={model.gardensAreExamples}
            onOpen={actions.openFriend}
            onSendWater={actions.sendWater}
            hasSentWater={actions.hasSentWater}
          />
          {model.gardensAreExamples ? (
            <AppText variant="footnote" color="muted">
              {t('list.examples')}
            </AppText>
          ) : null}
        </View>
      )}

      {model.requests.length === 0 ? null : (
        <View style={styles.part}>
          <SectionHeader title={t('list.requestsTitle')} />
          {model.requests.map((request) => (
            <Card contentGap="md" key={request.userId}>
              <FriendsRow
                label={request.name}
                detail={t('list.requestDetail')}
                leading={
                  <Avatar
                    content={{ initial: initialOf(request.name) }}
                    color={avatarIndexOf(request.userId)}
                    size="large"
                  />
                }
                testID={`request-${request.userId}`}
              />
              <FriendsButtonPair>
                <ActionButton
                  variant={acceptKind}
                  label={t('list.acceptShort')}
                  accessibilityLabel={t('list.accept', { name: request.name })}
                  onPress={() => actions.accept(request.userId)}
                  grows
                  testID={`request-accept-${request.userId}`}
                />
                <ActionButton
                  variant={declineKind}
                  label={t('list.declineShort')}
                  accessibilityLabel={t('list.decline', { name: request.name })}
                  onPress={() => actions.decline(request.userId)}
                  grows
                  testID={`request-decline-${request.userId}`}
                />
              </FriendsButtonPair>
            </Card>
          ))}
          {refusal === null ? null : (
            <AppText variant="footnote" color="muted">
              {t(`refusals.${refusal}`)}
            </AppText>
          )}
        </View>
      )}

      <View style={styles.part}>
        <SectionHeader title={t('list.groupsTitle')} />
        <Card contentGap="md" style={styles.groups}>
          {model.groups.length === 0 ? (
            <FriendsRow label={t('list.noGroups')} testID="groups-empty" />
          ) : (
            model.groups.map((group) => (
              <View key={group.id}>
                <FriendsRow
                  label={group.name}
                  detail={t('list.members', { count: group.memberCount })}
                  leading={<Icon symbol={GROUP_SYMBOL} color="actionTint" />}
                  onPress={() => actions.openGroup(group.id)}
                  accessibilityLabel={`${group.name}, ${t('list.members', { count: group.memberCount })}`}
                  testID={`group-${group.id}`}
                />
                <FriendsSeparator />
              </View>
            ))
          )}
          <FriendsRow
            label={t('list.createGroup')}
            labelColor="actionTint"
            leading={<Icon symbol={PLUS_SYMBOL} color="actionTint" />}
            onPress={actions.createGroup}
            accessibilityLabel={t('list.createGroup')}
            testID="groups-create"
          />
        </Card>
      </View>

      <View style={styles.part}>
        {model.friends.length === 0 ? null : (
          <InviteLine
            title={t('invite.title')}
            text={t('invite.text')}
            onPress={actions.addFriend}
            testID="friends-invite"
          />
        )}
        {model.isDemonstration ? (
          <AppText variant="footnote" color="muted" testID="friends-demo-note">
            {notice === 'not-connected' ? t('notConnected') : t('demoNote')}
          </AppText>
        ) : null}
      </View>
    </FriendsPage>
  );
}

/**
 * « Inviter un proche », v3: the three tiles and the code card become one line, which opens the
 * sheet where everything is (the QR code, sharing my code, scanning theirs, typing their code).
 * One row, one action (apple-design › simplicity; lists-and-tables.md: a disclosure row).
 */
function InviteLine({
  title,
  text,
  onPress,
  testID,
}: {
  title: string;
  text: string;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Card tone="raised" padding="sm">
      <FriendsRow
        label={title}
        detail={text}
        leading={<Icon symbol={QR_SYMBOL} textStyle="title2" color="actionTint" />}
        onPress={onPress}
        accessibilityLabel={`${title}, ${text}`}
        testID={testID}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  // The title of a tab starts at the same place on every tab (`layout.tabTitle`); the page
  // already keeps `spacing.md` above its content and `layout.screenMargin` beside it.
  title: {
    marginTop: layout.tabTitle.top - spacing.md,
    marginStart: layout.tabTitle.inset - layout.screenMargin,
    gap: spacing.xs,
  },
  part: { gap: spacing.md },
  groups: { gap: spacing.none, paddingVertical: spacing.sm },
});
