/**
 * No friend of the demonstration on the home screen (owner's decision of 5 December 2026, D112):
 * « Mostapha » showed there without the « Exemple » mention of the Proches tab. The examples stay
 * in the Proches tab; the home line shows only real friends.
 */
import { render, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { DEMO_USERS } from '@/data/social';
import { parseLocalDate } from '@/domain/shared/local-date';
import { createSocialStore, type SocialClient } from '@/features/friends/social-store';
import { signedInDemoForTest, withStore } from '@/features/friends/test-support/demo';

import { FriendsChip, hasFriendLine } from '../friends-chip';
import { useNeighbourGardens } from '../neighbours';

const TODAY = parseLocalDate('2026-12-05');

describe('the friends of the home line', () => {
  it('shows nobody while the friends are the demonstration’s examples', async () => {
    const { store } = await signedInDemoForTest();
    // The demonstration does have friends: the Proches tab lists them with their label.
    expect(await store.client.repository.listFriends()).not.toHaveLength(0);
    const { result } = await renderHook(() => useNeighbourGardens(TODAY), {
      wrapper: ({ children }: { children: ReactNode }) => withStore(store, <>{children}</>),
    });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current).toEqual({ status: 'ready', gardens: [] });
    expect(hasFriendLine(result.current)).toBe(false);
    expect(Object.keys(DEMO_USERS).length).toBeGreaterThan(0);
  });

  it('shows the real friends of a real account', async () => {
    const { demo } = await signedInDemoForTest();
    // The same tables, read as a real account: only the flag differs.
    const real: SocialClient = {
      isDemonstration: false,
      auth: demo.auth,
      repository: demo.repository,
    };
    const store = createSocialStore(real, { providersReady: true });
    const { result } = await renderHook(() => useNeighbourGardens(TODAY), {
      wrapper: ({ children }: { children: ReactNode }) => withStore(store, <>{children}</>),
    });
    await waitFor(() => {
      expect(result.current.status).toBe('ready');
      expect(hasFriendLine(result.current)).toBe(true);
    });
  });

  it('draws no line, no empty pill, when there is nobody to show', async () => {
    const { toJSON } = await render(
      <FriendsChip
        neighbours={{ status: 'ready', gardens: [] }}
        onOpenFriend={jest.fn()}
        glass={{ appearance: 'light', veil: 0.5 }}
      />,
    );
    expect(toJSON()).toBeNull();
  });
});
