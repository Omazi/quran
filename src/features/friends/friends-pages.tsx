import { useEffect, type ReactNode } from 'react';

import { useGenderedTranslation } from '@/features/gender';
import type { GroupId, UserId } from '@/domain/social';
import {
  friendGardenView,
  GardenViewerScreen,
  usePrefetchGardens,
  type GardenViewBadge,
} from '@/features/gardens';
import type { ConfirmAction } from '@/ui';

import { AddFriendScreen } from './add-friend-screen';
import { FriendScreen, type FriendOptionsMenu } from './friend-screen';
import { FriendsListScreen } from './friends-list-screen';
import { GroupScreen, NewGroupScreen } from './group-screen';
import { ScanInviteScreen } from './scan-invite-screen';
import { FriendsLoading, FriendsUnavailable } from './screen-states';
import { SignInScreen } from './sign-in-screen';
import {
  useAddFriend,
  useFriendPage,
  useFriendsList,
  useGroup,
  useNewGroup,
  useScanInvite,
  type FriendsListDependencies,
  type FriendsListNavigation,
} from './use-friends';
import { useSignIn, useTabSession } from './use-session';

export type { FriendOptionsItem, FriendOptionsMenu } from './friend-screen';

/**
 * Each page of the tab: its hook, then its screen, with a loading and a failed state between
 * them. The routes of src/app give the navigation and nothing else.
 */

function Failed() {
  const { t } = useGenderedTranslation('friends');
  return (
    <FriendsUnavailable
      title={t('failed.title')}
      description={t('failed.text')}
      testID="friends-failed"
    />
  );
}

/**
 * The root of the tab: the list. Sign-in comes first only in a build that shows it (the
 * `friendsSignIn` flag); otherwise the demonstration opens by itself (`useTabSession`).
 */
/** The root of the tab; `together` is what the route adds under « Ensemble » (D109). */
export function FriendsHome(
  props: FriendsListNavigation & FriendsListDependencies & { together?: ReactNode },
) {
  const session = useTabSession();
  if (session.status === 'loading') return <FriendsLoading testID="friends-loading" />;
  if (session.status === 'failed') return <Failed />;
  if (session.status === 'signed-out') return <SignInPage />;
  return <FriendsListPage {...props} />;
}

/**
 * Every page but the root needs a session: a link that opens one directly, before sign-in (or
 * after the demonstration was reset), gets the sign-in screen instead of an error, or, in a build
 * without sign-in, the demonstration's session.
 */
function SignedIn({ children }: { children: ReactNode }) {
  const session = useTabSession();
  if (session.status === 'loading') return <FriendsLoading testID="friends-loading" />;
  if (session.status === 'failed') return <Failed />;
  if (session.status === 'signed-out') return <SignInPage />;
  return <>{children}</>;
}

function SignInPage() {
  const { model, actions } = useSignIn();
  return <SignInScreen model={model} actions={actions} />;
}

function FriendsListPage({
  share,
  together,
  ...navigation
}: FriendsListNavigation & FriendsListDependencies & { together?: ReactNode }) {
  const { state, refusal, notice, closeness, actions } = useFriendsList(navigation, {
    share,
  });
  // D162: their gardens' 3D models, fetched ahead as soon as the list is known.
  usePrefetchFriendGardens(state.status === 'ready' ? state.value.friends : null);
  if (state.status === 'loading') return <FriendsLoading testID="friends-loading" />;
  if (state.status === 'failed') return <Failed />;
  return (
    <FriendsListScreen
      model={state.value}
      refusal={refusal}
      actions={actions}
      closeness={closeness}
      notice={notice}
      together={together}
    />
  );
}

/** Gives the title of the page to the navigation bar, once it is known. */
function useTitle(title: string | null, onTitle: ((title: string) => void) | undefined) {
  useEffect(() => {
    if (title !== null) onTitle?.(title);
  }, [title, onTitle]);
}

function FriendPageContent({
  userId,
  goBack,
  confirm,
  openReader,
  renderOptions,
  isFocused = true,
  openBadgeGarden,
  onBarAppearance,
}: {
  userId: UserId;
  goBack(): void;
  confirm?: ConfirmAction;
  /** "Lire et arroser": the reader, where the person left off. */
  openReader?: () => void;
  /** Draws the More menu in the navigation bar (see `FriendScreen`). */
  renderOptions?: (menu: FriendOptionsMenu) => ReactNode;
  /** The page is in front (see `FriendScreen`). */
  isFocused?: boolean;
  /** Opens the garden of one of their badges (the garden viewer). */
  openBadgeGarden?: (badge: GardenViewBadge) => void;
  /** The words of the bar over the sky of the hour: dark by day, light at night (D94). */
  onBarAppearance?: (appearance: 'light' | 'dark') => void;
}) {
  // No title in the bar: the friend's name is the page's own title, in the serif (D109).
  const { state, refusal, actions } = useFriendPage(userId, { goBack, confirm });
  if (state.status === 'loading') return <FriendsLoading testID="friend-loading" />;
  if (state.status === 'failed') return <Failed />;
  return (
    <FriendScreen
      model={state.value}
      refusal={refusal}
      actions={actions}
      openReader={openReader}
      renderOptions={renderOptions}
      isFocused={isFocused}
      openBadgeGarden={openBadgeGarden}
      onBarAppearance={onBarAppearance}
    />
  );
}

/**
 * The garden of one of a friend's badges (`/friends/garden?id=…&badge=…`): a completed khatma's
 * garden whole, their garden in progress exactly as their page shows it now, never filled (owner,
 * 28 November 2026). The bar says whose garden it is.
 */
function FriendGardenPageContent({
  userId,
  badge,
  goBack,
  onTitle,
  isFocused,
}: {
  userId: UserId;
  badge: GardenViewBadge | null;
  goBack(): void;
  onTitle?: (title: string) => void;
  isFocused?: boolean;
}) {
  const { t } = useGenderedTranslation('friends');
  const { state } = useFriendPage(userId, { goBack });
  const friend = state.status === 'ready' && state.value.status === 'friend' ? state.value : null;
  useTitle(friend === null ? null : t('friend.gardenTitle', { name: friend.card.name }), onTitle);
  if (state.status === 'loading') return <FriendsLoading testID="friend-loading" />;
  if (state.status === 'failed') return <Failed />;
  const view =
    friend === null || badge === null
      ? null
      : friendGardenView(
          friend.level?.badges ?? [],
          friend.card.garden,
          friend.card.hizbCompleted,
          badge,
        );
  return (
    <GardenViewerScreen
      view={view}
      isFocused={isFocused}
      ownerName={friend?.card.name}
      testID="friend-garden-viewer"
    />
  );
}

function AddFriendPageContent({
  openFriend,
  openScanner,
  linkedCode,
  share,
}: {
  openFriend(userId: UserId): void;
  openScanner(): void;
  /** The code of a link of invitation that opened the page, as it came. */
  linkedCode?: string;
  share?: (message: string) => Promise<unknown>;
}) {
  const { model, actions } = useAddFriend({ openFriend, openScanner, linkedCode, share });
  return <AddFriendScreen model={model} actions={actions} />;
}

function ScanInvitePageContent({ openFriend }: { openFriend(userId: UserId): void }) {
  const { model, actions } = useScanInvite({ openFriend });
  return <ScanInviteScreen model={model} actions={actions} />;
}

function GroupPageContent({
  groupId,
  openPerson,
  onTitle,
}: {
  groupId: GroupId;
  openPerson(userId: UserId): void;
  onTitle?: (title: string) => void;
}) {
  const { t } = useGenderedTranslation('friends');
  const { state, refusal, actions } = useGroup(groupId, { openPerson });
  // The name is the page's own large title (ui-award `group`, D94); the bar keeps its back button.
  void onTitle;
  if (state.status === 'loading') return <FriendsLoading testID="group-loading" />;
  if (state.status === 'failed') return <Failed />;
  if (state.status === 'not-found') {
    return (
      <FriendsUnavailable
        title={t('group.notFoundTitle')}
        description={t('group.notFoundText')}
        testID="group-not-found"
      />
    );
  }
  return <GroupScreen model={state.value} refusal={refusal} actions={actions} />;
}

function NewGroupPageContent({ openGroup }: { openGroup(groupId: GroupId): void }) {
  const { model, actions } = useNewGroup({ openGroup });
  return <NewGroupScreen model={model} actions={actions} />;
}

export function FriendPage(props: Parameters<typeof FriendPageContent>[0]) {
  return (
    <SignedIn>
      <FriendPageContent {...props} />
    </SignedIn>
  );
}

export function FriendGardenPage(props: Parameters<typeof FriendGardenPageContent>[0]) {
  return (
    <SignedIn>
      <FriendGardenPageContent {...props} />
    </SignedIn>
  );
}

export function AddFriendPage(props: Parameters<typeof AddFriendPageContent>[0]) {
  return (
    <SignedIn>
      <AddFriendPageContent {...props} />
    </SignedIn>
  );
}

export function ScanInvitePage(props: Parameters<typeof ScanInvitePageContent>[0]) {
  return (
    <SignedIn>
      <ScanInvitePageContent {...props} />
    </SignedIn>
  );
}

export function GroupPage(props: Parameters<typeof GroupPageContent>[0]) {
  return (
    <SignedIn>
      <GroupPageContent {...props} />
    </SignedIn>
  );
}

export function NewGroupPage(props: Parameters<typeof NewGroupPageContent>[0]) {
  return (
    <SignedIn>
      <NewGroupPageContent {...props} />
    </SignedIn>
  );
}

/** The levels of the friends' gardens that are fetched ahead (D162): those they show. */
function usePrefetchFriendGardens(friends: readonly { readonly level?: number | null }[] | null) {
  usePrefetchGardens(
    friends === null
      ? []
      : friends.flatMap((friend) =>
          friend.level === undefined || friend.level === null ? [] : [friend.level],
        ),
  );
}
