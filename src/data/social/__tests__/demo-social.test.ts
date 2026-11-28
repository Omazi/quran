import { addDays, parseLocalDate, type LocalDate } from '@/domain/shared/local-date';
import { SocialRuleError, type SocialRefusal } from '@/domain/social';

import {
  createDemoSocial,
  DEMO_GROUP_ID,
  DEMO_SIGNED_IN_USER,
  DEMO_USERS,
  type DemoSocial,
} from '../index';

const START = parseLocalDate('2026-11-24');
const { omar, mustapha, sarah, taghread } = DEMO_USERS;

/** A demonstration with a clock the test moves, signed in as Omar. */
async function signedIn(): Promise<{ demo: DemoSocial; clock: { day: LocalDate } }> {
  const clock = { day: START };
  const demo = createDemoSocial({ today: () => clock.day });
  await demo.auth.signInWithApple();
  return { demo, clock };
}

async function refusedWith(action: () => Promise<unknown>, reason: SocialRefusal): Promise<void> {
  const outcome = await action().then(
    () => null,
    (error: unknown) => error,
  );
  if (!(outcome instanceof SocialRuleError))
    throw new Error(`Expected "${reason}", got ${String(outcome)}`);
  expect(outcome.reason).toBe(reason);
}

describe('Demonstration of accounts and friends', () => {
  describe('it says that it is a demonstration', () => {
    it('the gateway, the repository and the session all say so', async () => {
      const { demo } = await signedIn();

      expect(demo.isDemonstration).toBe(true);
      expect(demo.auth.isDemonstration).toBe(true);
      expect(demo.repository.isDemonstration).toBe(true);
      expect((await demo.auth.getSession())?.isDemonstration).toBe(true);
    });
  });

  describe('sign-in', () => {
    it('nobody is signed in at the start', async () => {
      const demo = createDemoSocial({ today: () => START });

      expect(await demo.auth.getSession()).toBeNull();
    });

    it('the three ways open the same session of the demonstration, only the provider differs', async () => {
      const demo = createDemoSocial({ today: () => START });

      const apple = await demo.auth.signInWithApple();
      const google = await demo.auth.signInWithGoogle();
      const email = await demo.auth.signInWithEmail('omar@example.com', '123456');

      expect([apple.userId, google.userId, email.userId]).toEqual([
        DEMO_SIGNED_IN_USER,
        DEMO_SIGNED_IN_USER,
        DEMO_SIGNED_IN_USER,
      ]);
      expect([apple.provider, google.provider, email.provider]).toEqual([
        'apple',
        'google',
        'email',
      ]);
    });

    it('the e-mail way still refuses a malformed address or code, as the real one will', async () => {
      const demo = createDemoSocial({ today: () => START });

      await refusedWith(() => demo.auth.requestEmailCode('omar'), 'email-malformed');
      await refusedWith(
        () => demo.auth.signInWithEmail('omar@example.com', '12'),
        'email-code-malformed',
      );
      expect(await demo.auth.getSession()).toBeNull();
    });

    it('before sign-in and after sign-out, nothing can be read or done', async () => {
      const demo = createDemoSocial({ today: () => START });
      await refusedWith(() => demo.repository.getMyProfile(), 'not-signed-in');

      await demo.auth.signInWithGoogle();
      await demo.auth.signOut();

      await refusedWith(() => demo.repository.listFriends(), 'not-signed-in');
    });

    it('deleting the account when nobody is signed in is refused', async () => {
      const demo = createDemoSocial({ today: () => START });

      await refusedWith(() => demo.auth.deleteAccount(), 'not-signed-in');
    });
  });

  describe('account deletion (rule 10)', () => {
    it('removes the person, signs them out, and the group passes to its oldest member', async () => {
      const { demo } = await signedIn();

      await demo.auth.deleteAccount();

      expect(await demo.auth.getSession()).toBeNull();
      const sarahsGroups = await demo.repositoryAs(sarah).listMyGroups();
      expect(sarahsGroups.map((group) => group.ownerId)).toEqual([mustapha]);
      // In the starting data every friendship is with Omar: Sarah is left with none.
      expect(await demo.repositoryAs(sarah).listFriends()).toEqual([]);
      await refusedWith(() => demo.repositoryAs(sarah).getPersonView(omar), 'person-unavailable');
    });

    it('signing in again after a deletion starts the demonstration over', async () => {
      const { demo } = await signedIn();
      await demo.auth.deleteAccount();

      await demo.auth.signInWithGoogle();

      expect((await demo.repository.getMyProfile()).displayName).toBe('Omar');
      expect(await demo.repository.listFriends()).toHaveLength(2);
    });
  });

  describe('profile (rule 1)', () => {
    it('is the profile of Omar, friends see his garden and level by default', async () => {
      const { demo } = await signedIn();

      expect(await demo.repository.getMyProfile()).toMatchObject({
        id: omar,
        displayName: 'Omar',
        showGarden: true,
        showLevel: true,
      });
    });

    it('the demonstration people each say what they are: Omar and Mostapha men, Sarah and Taghread women', async () => {
      const { demo } = await signedIn();

      expect((await demo.repository.getMyProfile()).gender).toBe('male');
      const friends = await demo.repository.listFriends();
      expect(Object.fromEntries(friends.map((friend) => [friend.userId, friend.gender]))).toEqual({
        [mustapha]: 'male',
        [sarah]: 'female',
      });
      // Taghread's request is a stranger's: the name only, no gender (rule 4); hers once a friend.
      const requests = await demo.repository.listFriendRequests();
      expect(requests.incoming.map((request) => request.person)).toEqual([
        { kind: 'other', userId: taghread, displayName: 'Taghread' },
      ]);
      expect(await demo.repositoryAs(sarah).getMyProfile()).toMatchObject({ gender: 'female' });
      await demo.repository.acceptFriendRequest(taghread);
      expect(await demo.repository.getPersonView(taghread)).toMatchObject({ gender: 'female' });
    });

    it('the person changes their gender, and friends see it at once; null says "not said"', async () => {
      const { demo } = await signedIn();

      await demo.repository.updateMyProfile({ gender: 'female' });
      expect(await demo.repositoryAs(sarah).getPersonView(omar)).toMatchObject({
        kind: 'friend',
        gender: 'female',
      });
      await demo.repository.updateMyProfile({ gender: null });
      expect(await demo.repositoryAs(sarah).getPersonView(omar)).toMatchObject({ gender: null });
      await expect(
        demo.repository.updateMyProfile({ gender: 'x' as unknown as 'male' }),
      ).rejects.toThrow(RangeError);
    });

    it('a new name is checked by the rule, and a refused name changes nothing', async () => {
      const { demo } = await signedIn();

      await refusedWith(
        () => demo.repository.updateMyProfile({ displayName: '   ' }),
        'name-empty',
      );
      expect((await demo.repository.getMyProfile()).displayName).toBe('Omar');
      expect(
        (await demo.repository.updateMyProfile({ displayName: ' Abu Omar ' })).displayName,
      ).toBe('Abu Omar');
    });

    it('a friend sees the reading counters of the demonstration people, as numbers that fit their gardens', async () => {
      const { demo } = await signedIn();

      // Taghread's garden is seen once her request is accepted.
      await demo.repository.acceptFriendRequest(taghread);
      const seen = await demo.repository.getPersonView(taghread);
      // Taghread has finished one whole khatma: 77,430 words and 6,236 verses.
      expect(seen).toMatchObject({
        level: { wordsRead: 77_430, versesRead: 6236, hasanatEstimate: 3_329_490 },
      });
      for (const person of [mustapha, sarah, taghread]) {
        const view = await demo.repository.getPersonView(person);
        if (view === null || view.kind !== 'friend' || view.level === null)
          throw new Error('Expected a friend with a level');
        expect(Number.isSafeInteger(view.level.wordsRead)).toBe(true);
        expect(view.level.versesRead).toBeLessThan(view.level.wordsRead);
        expect(view.level.hasanatEstimate).toBeGreaterThan(view.level.wordsRead);
      }
    });

    it('hiding the level hides the reading counters from friends too (rule 4)', async () => {
      const { demo } = await signedIn();
      await demo.repository.updateMyProfile({ showLevel: false });

      const seenBySarah = await demo.repositoryAs(sarah).getPersonView(omar);

      expect(JSON.stringify(seenBySarah)).not.toMatch(/wordsRead|versesRead|hasanatEstimate/);
    });

    it('hiding the garden hides it from friends at once (rule 4)', async () => {
      const { demo } = await signedIn();
      await demo.repository.updateMyProfile({ showGarden: false, showLevel: false });

      const seenBySarah = await demo.repositoryAs(sarah).getPersonView(omar);

      expect(seenBySarah).toMatchObject({ kind: 'friend', garden: null, level: null });
    });
  });

  describe('search by name (rule 11)', () => {
    it('finds a friend and a waiting request by the start of the name, with the relation', async () => {
      const { demo } = await signedIn();

      expect(await demo.repository.searchPeople('sa')).toEqual([
        { userId: sarah, displayName: 'Sarah', relation: 'friend' },
      ]);
      expect(await demo.repository.searchPeople(' TA ')).toEqual([
        { userId: taghread, displayName: 'Taghread', relation: 'request-received' },
      ]);
    });

    it('never finds oneself', async () => {
      const { demo } = await signedIn();

      expect(await demo.repository.searchPeople('omar')).toEqual([]);
    });

    it('a refused query is a refusal of the rule, and nothing is searched', async () => {
      const { demo } = await signedIn();

      await refusedWith(() => demo.repository.searchPeople('o'), 'search-query-too-short');
      await refusedWith(
        () => demo.repository.searchPeople('a\nb'),
        'search-query-forbidden-character',
      );
    });

    it('a stranger is found with relation none, and the request I send shows as sent', async () => {
      const { demo } = await signedIn();
      const mustaphas = demo.repositoryAs(mustapha);

      expect(await mustaphas.searchPeople('tag')).toEqual([
        { userId: taghread, displayName: 'Taghread', relation: 'none' },
      ]);
      await mustaphas.sendFriendRequest(taghread);
      expect((await mustaphas.searchPeople('tag'))[0]?.relation).toBe('request-sent');
    });

    it('a block hides both people from each other, whoever blocked', async () => {
      const { demo } = await signedIn();
      await demo.repository.blockPerson(sarah);

      expect(await demo.repository.searchPeople('sa')).toEqual([]);
      expect(await demo.repositoryAs(sarah).searchPeople('om')).toEqual([]);
      // Others are not affected.
      expect((await demo.repositoryAs(mustapha).searchPeople('sa')).map((r) => r.userId)).toEqual([
        sarah,
      ]);
    });
  });

  describe('friends (rules 2 and 4)', () => {
    it('lists two friends in two states, by name', async () => {
      const { demo } = await signedIn();

      const friends = await demo.repository.listFriends();

      expect(friends.map((friend) => friend.displayName)).toEqual(['Mostapha', 'Sarah']);
      expect(friends.map((friend) => friend.garden?.hizbCompleted)).toEqual([42, 9]);
    });

    it('lists the request that waits, and accepting it makes a third friend, her garden complete', async () => {
      const { demo } = await signedIn();
      const before = await demo.repository.listFriendRequests();
      expect(before.incoming.map((request) => request.person.displayName)).toEqual(['Taghread']);
      expect(before.outgoing).toEqual([]);

      await demo.repository.acceptFriendRequest(taghread);

      const friends = await demo.repository.listFriends();
      expect(friends.map((friend) => friend.displayName)).toContain('Taghread');
      expect(friends.find((friend) => friend.userId === taghread)?.garden?.hizbCompleted).toBe(60);
      expect((await demo.repository.listFriendRequests()).incoming).toEqual([]);
    });

    it('a request is answered by the other side: Mostapha asks Taghread, she accepts, only she can', async () => {
      const { demo } = await signedIn();
      await demo.repositoryAs(mustapha).sendFriendRequest(taghread);

      await refusedWith(
        () => demo.repositoryAs(mustapha).acceptFriendRequest(taghread),
        'not-the-addressee',
      );
      await demo.repositoryAs(taghread).acceptFriendRequest(mustapha);

      expect(
        (await demo.repositoryAs(mustapha).listFriends()).map((friend) => friend.userId),
      ).toContain(taghread);
    });

    it('a request to someone who asked first accepts theirs: one relation per pair', async () => {
      const { demo } = await signedIn();

      await demo.repository.sendFriendRequest(taghread);

      expect((await demo.repository.listFriends()).map((friend) => friend.userId)).toContain(
        taghread,
      );
    });

    it('nobody adds themselves, and nobody asks a person who does not exist', async () => {
      const { demo } = await signedIn();

      await refusedWith(() => demo.repository.sendFriendRequest(omar), 'cannot-befriend-yourself');
      await refusedWith(
        () => demo.repository.sendFriendRequest('demo-nobody'),
        'person-unavailable',
      );
    });

    it('a declined request can be sent again after the waiting time, not before', async () => {
      const { demo, clock } = await signedIn();
      await demo.repositoryAs(mustapha).sendFriendRequest(taghread);
      await demo.repositoryAs(taghread).declineFriendRequest(mustapha);

      await refusedWith(
        () => demo.repositoryAs(mustapha).sendFriendRequest(taghread),
        'request-declined-recently',
      );
      clock.day = addDays(START, 7);
      await demo.repositoryAs(mustapha).sendFriendRequest(taghread);

      // Still one row for the pair: the new request replaced the declined one.
      const incoming = (await demo.repositoryAs(taghread).listFriendRequests()).incoming;
      expect(incoming.map((request) => [request.person.userId, request.sentOn])).toEqual([
        [mustapha, addDays(START, 7)],
      ]);
    });

    it('a friend can be removed by either of the two, and then asked again at once', async () => {
      const { demo } = await signedIn();

      await demo.repositoryAs(sarah).removeFriend(omar);

      expect((await demo.repository.listFriends()).map((friend) => friend.displayName)).toEqual([
        'Mostapha',
      ]);
      await demo.repository.sendFriendRequest(sarah);
      expect((await demo.repository.listFriendRequests()).outgoing).toHaveLength(1);
    });

    it('a person who is not a friend shows a name only', async () => {
      const { demo } = await signedIn();

      expect(await demo.repository.getPersonView(taghread)).toEqual({
        kind: 'other',
        userId: taghread,
        displayName: 'Taghread',
      });
    });
  });

  describe('blocking (rule 3)', () => {
    it('removes the friend, hides them both ways, and the blocked person cannot tell why', async () => {
      const { demo } = await signedIn();

      await demo.repository.blockPerson(sarah);

      expect((await demo.repository.listFriends()).map((friend) => friend.userId)).not.toContain(
        sarah,
      );
      expect(await demo.repository.getPersonView(sarah)).toBeNull();
      expect(await demo.repositoryAs(sarah).getPersonView(omar)).toBeNull();
      await refusedWith(
        () => demo.repositoryAs(sarah).sendFriendRequest(omar),
        'person-unavailable',
      );
      await refusedWith(
        () => demo.repositoryAs(sarah).sendNudge(omar, 'encourage'),
        'person-unavailable',
      );
      expect(await demo.repository.listBlockedPeople()).toEqual([
        { userId: sarah, displayName: 'Sarah', blockedOn: START },
      ]);
    });

    it('a blocked person cannot be added to a group by the one who blocked, and the nudges received from them are hidden', async () => {
      const { demo } = await signedIn();
      await demo.repositoryAs(mustapha).sendNudge(omar, 'encourage');
      const group = await demo.repository.createGroup('Work');
      await demo.repository.blockPerson(mustapha);

      await refusedWith(
        () => demo.repository.addGroupMember(group.id, mustapha),
        'you-blocked-them',
      );
      expect(await demo.repository.listReceivedNudges()).toEqual([]);
    });

    it('unblocking does not bring the friendship back: the two are strangers who may ask again', async () => {
      const { demo } = await signedIn();
      await demo.repository.blockPerson(sarah);

      await demo.repository.unblockPerson(sarah);

      expect(await demo.repository.listBlockedPeople()).toEqual([]);
      expect((await demo.repository.getPersonView(sarah))?.kind).toBe('other');
      await refusedWith(() => demo.repository.unblockPerson(sarah), 'not-blocked');
    });

    it('nobody blocks themselves', async () => {
      const { demo } = await signedIn();

      await refusedWith(() => demo.repository.blockPerson(omar), 'cannot-block-yourself');
    });
  });

  describe('invitation code (rule 6)', () => {
    it('a code makes the person who types it a friend of the owner', async () => {
      const { demo } = await signedIn();
      const invite = await demo.repository.createInvite();

      const view = await demo.repositoryAs(taghread).acceptInvite(invite.code);

      expect(view).toMatchObject({ kind: 'friend', userId: omar, displayName: 'Omar' });
      expect(invite.createdOn).toBe(START);
    });

    it('two codes are never the same, and the same run gives the same codes', async () => {
      const first = await signedIn();
      const second = await signedIn();

      const codes = [
        await first.demo.repository.createInvite(),
        await first.demo.repository.createInvite(),
      ];

      expect(codes[0]!.code).not.toBe(codes[1]!.code);
      expect((await second.demo.repository.createInvite()).code).toBe(codes[0]!.code);
    });

    it('refuses a malformed code, an unknown code, an own code and an expired code', async () => {
      const { demo, clock } = await signedIn();
      const invite = await demo.repository.createInvite();

      await refusedWith(
        () => demo.repositoryAs(taghread).acceptInvite('abc'),
        'invite-code-malformed',
      );
      await refusedWith(
        () => demo.repositoryAs(taghread).acceptInvite('AAAAAAAA'),
        'invite-not-found',
      );
      await refusedWith(() => demo.repository.acceptInvite(invite.code), 'invite-is-yours');
      clock.day = addDays(invite.expiresOn, 1);
      await refusedWith(
        () => demo.repositoryAs(taghread).acceptInvite(invite.code),
        'invite-expired',
      );
    });
  });

  describe('nudges (rule 7)', () => {
    it('Omar encourages a friend once a day, and the friend finds it with his name', async () => {
      const { demo, clock } = await signedIn();

      await demo.repository.sendNudge(mustapha, 'congratulate');
      await refusedWith(
        () => demo.repository.sendNudge(mustapha, 'encourage'),
        'already-nudged-today',
      );
      clock.day = addDays(START, 1);
      await demo.repository.sendNudge(mustapha, 'encourage');

      const received = await demo.repositoryAs(mustapha).listReceivedNudges();
      expect(received.map((nudge) => [nudge.fromName, nudge.kind, nudge.sentOn])).toEqual([
        ['Omar', 'encourage', addDays(START, 1)],
        ['Omar', 'congratulate', START],
      ]);
    });

    it('Omar has already received one, newest first', async () => {
      const { demo } = await signedIn();

      expect(await demo.repository.listReceivedNudges()).toEqual([
        { fromId: mustapha, fromName: 'Mostapha', kind: 'encourage', sentOn: addDays(START, -1) },
      ]);
    });

    it('is refused to someone who is not a friend', async () => {
      const { demo } = await signedIn();

      await refusedWith(() => demo.repository.sendNudge(taghread, 'encourage'), 'not-friends');
    });
  });

  describe('groups (rules 8 and 9)', () => {
    it('lists the group of Omar with its members and a weekly leaderboard that counts everybody', async () => {
      const { demo } = await signedIn();

      const groups = await demo.repository.listMyGroups();
      const members = await demo.repository.listGroupMembers(DEMO_GROUP_ID);
      const board = await demo.repository.getGroupLeaderboard(DEMO_GROUP_ID, {
        kind: 'week',
        day: START,
      });

      expect(groups.map((group) => group.name)).toEqual(['Famille']);
      expect(members.map((member) => [member.displayName, member.role])).toEqual([
        ['Omar', 'owner'],
        ['Mostapha', 'member'],
        ['Sarah', 'member'],
      ]);
      expect(board.map((entry) => entry.displayName).sort()).toEqual(['Mostapha', 'Omar', 'Sarah']);
      expect(board[0]!.rank).toBe(1);
    });

    it('publishing the pages read today changes the leaderboard', async () => {
      const { demo } = await signedIn();
      await demo.repository.publishDailyReading(START, 600);

      const board = await demo.repository.getGroupLeaderboard(DEMO_GROUP_ID, {
        kind: 'week',
        day: START,
      });

      expect(board[0]).toMatchObject({ userId: omar, rank: 1 });
    });

    it('a group is created with its creator as owner, and a friend can be added, a non-friend cannot', async () => {
      const { demo } = await signedIn();

      const group = await demo.repository.createGroup('  Work  ');
      await demo.repository.addGroupMember(group.id, mustapha);

      expect(group).toMatchObject({ name: 'Work', ownerId: omar });
      expect(
        (await demo.repository.listGroupMembers(group.id)).map((member) => member.userId),
      ).toEqual([omar, mustapha]);
      await refusedWith(() => demo.repository.addGroupMember(group.id, taghread), 'not-friends');
      await refusedWith(() => demo.repository.createGroup(''), 'name-empty');
    });

    it('two groups never share an identifier', async () => {
      const { demo } = await signedIn();

      const first = await demo.repository.createGroup('A');
      const second = await demo.repository.createGroup('B');

      expect(new Set([DEMO_GROUP_ID, first.id, second.id]).size).toBe(3);
    });

    it('the owner must hand the group over to leave it; the next owner takes it', async () => {
      const { demo } = await signedIn();

      await refusedWith(
        () => demo.repository.leaveGroup(DEMO_GROUP_ID, null),
        'owner-must-hand-over',
      );
      await refusedWith(
        () => demo.repository.leaveGroup(DEMO_GROUP_ID, taghread),
        'successor-not-a-member',
      );
      await demo.repository.leaveGroup(DEMO_GROUP_ID, sarah);

      expect(await demo.repository.listMyGroups()).toEqual([]);
      expect((await demo.repositoryAs(sarah).listMyGroups())[0]?.ownerId).toBe(sarah);
    });

    it('a group of other people cannot be seen: it is the answer for a group that does not exist', async () => {
      const { demo } = await signedIn();
      const group = await demo.repositoryAs(mustapha).createGroup('Private');

      await refusedWith(() => demo.repository.listGroupMembers(group.id), 'group-not-found');
      await refusedWith(
        () => demo.repository.getGroupLeaderboard(group.id, { kind: 'week', day: START }),
        'group-not-found',
      );
      await refusedWith(
        () => demo.repository.listGroupMembers('demo-group-404'),
        'group-not-found',
      );
    });

    it('a group disappears when its owner leaves it alone', async () => {
      const { demo } = await signedIn();
      const group = await demo.repository.createGroup('Solo');

      await demo.repository.leaveGroup(group.id, null);

      expect((await demo.repository.listMyGroups()).map((row) => row.id)).toEqual([DEMO_GROUP_ID]);
    });
  });

  describe('publishing (rule 5)', () => {
    it('the garden summary of Omar, seen by a friend, follows what his app published', async () => {
      const { demo } = await signedIn();

      await demo.repository.publishGardenSummary({
        khatmNumber: 2,
        hizbCompleted: 30,
        health: 0.6,
        lastWateredOn: START,
        streakDays: 6,
        badgeCount: 1,
        wordsRead: 99_367,
        versesRead: 8000,
        hasanatEstimate: 4_272_781,
      });

      const view = await demo.repositoryAs(mustapha).getPersonView(omar);
      expect(view).toMatchObject({
        kind: 'friend',
        garden: { hizbCompleted: 30, health: 0.6, updatedOn: START },
        level: { level: 2 },
      });
    });

    it('refuses an invalid summary, a duplicate badge and an impossible reading, and keeps what was there', async () => {
      const { demo } = await signedIn();

      await expect(
        demo.repository.publishGardenSummary({
          khatmNumber: 2,
          hizbCompleted: 61,
          health: 0.6,
          lastWateredOn: START,
          streakDays: 6,
          badgeCount: 1,
          wordsRead: 99_367,
          versesRead: 8000,
          hasanatEstimate: 4_272_781,
        }),
      ).rejects.toThrow(RangeError);
      await expect(
        demo.repository.publishBadges([
          { khatmNumber: 1, completedOn: START },
          { khatmNumber: 1, completedOn: START },
        ]),
      ).rejects.toThrow(RangeError);
      await expect(demo.repository.publishDailyReading(START, 605)).rejects.toThrow(RangeError);

      const view = await demo.repositoryAs(mustapha).getPersonView(omar);
      expect(view).toMatchObject({
        garden: { hizbCompleted: 17 },
        level: { badges: [{ khatmNumber: 1 }] },
      });
    });

    it('publishing the reading of a day twice keeps the last value: one row per person and per day', async () => {
      const { demo } = await signedIn();
      await demo.repository.publishDailyReading(START, 10);
      await demo.repository.publishDailyReading(START, 20);

      const board = await demo.repository.getGroupLeaderboard(DEMO_GROUP_ID, {
        kind: 'week',
        day: START,
      });
      const month = await demo.repository.getGroupLeaderboard(DEMO_GROUP_ID, {
        kind: 'month',
        day: START,
      });

      expect(board.find((entry) => entry.userId === omar)!.newPages).toBeGreaterThanOrEqual(20);
      expect(month.find((entry) => entry.userId === omar)!.newPages).toBeGreaterThanOrEqual(20);
    });

    it('publishing badges replaces the list', async () => {
      const { demo } = await signedIn();
      await demo.repository.publishBadges([
        { khatmNumber: 1, completedOn: START },
        { khatmNumber: 2, completedOn: START },
      ]);

      const view = await demo.repositoryAs(mustapha).getPersonView(omar);

      expect(view).toMatchObject({ level: { badges: [{ khatmNumber: 1 }, { khatmNumber: 2 }] } });
    });
  });

  it('what a friend sees of Omar holds no page number and no hour', async () => {
    const { demo } = await signedIn();

    const text = JSON.stringify(await demo.repositoryAs(sarah).getPersonView(omar));

    expect(text).not.toMatch(/page|journal|hour|time/i);
  });
});
