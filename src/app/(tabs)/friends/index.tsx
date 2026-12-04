import { router } from 'expo-router';

import { FriendsHome } from '@/features/friends';
import { MemorialTogether } from '@/features/memorial';

/**
 * The root of the Proches tab. It only composes: navigation in, the feature page out. The pages
 * it opens are pushed on the tab's own stack (./_layout.tsx), under the tab bar. Under
 * « Ensemble », after the groups, the khatmas for the departed (D109, D110): one row each, and the
 * row that makes a new one, whose pages are over the tabs (src/app/memorial).
 */
export default function FriendsRoute() {
  return (
    <FriendsHome
      openFriend={(userId) => router.push({ pathname: '/friends/[id]', params: { id: userId } })}
      openGroup={(groupId) =>
        router.push({ pathname: '/friends/group/[id]', params: { id: groupId } })
      }
      addFriend={() => router.push('/friends/add')}
      createGroup={() => router.push('/friends/new-group')}
      openScanner={() => router.push('/friends/scan')}
      together={
        <MemorialTogether
          onStart={() => router.push('/memorial')}
          onCreate={() => router.push('/memorial/new')}
          onOpen={(id) => router.push(`/memorial/${id}`)}
        />
      }
    />
  );
}
