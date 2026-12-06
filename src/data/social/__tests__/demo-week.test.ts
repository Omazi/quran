/**
 * One demonstration, the same everywhere (review of 6 December 2026, bug 7; D121): the group
 * « Famille » of the demonstration and the example week of the Proches tab show the same people
 * with the same pages, and « me » is the person's own pages read for the first time, from the
 * phone's journal, never an invented number.
 */
import { addDays, parseLocalDate, type LocalDate } from '@/domain/shared/local-date';

import { createDemoSocial, DEMO_GROUP_ID, DEMO_USERS, demoGroupWeek } from '../index';

// A Sunday: the whole week counts.
const TODAY = parseLocalDate('2026-12-06');
const MONDAY = addDays(TODAY, -6);
const own = new Map<LocalDate, number>([
  [MONDAY, 4],
  [addDays(TODAY, -2), 7],
  [TODAY, 3],
  // Last week: not in this week's count.
  [addDays(TODAY, -8), 30],
]);

describe('the demonstration and its example week', () => {
  it('counts my own pages in the group of the demonstration, from the phone', async () => {
    const demo = createDemoSocial({ today: () => TODAY, ownReadings: () => own });
    await demo.auth.signInWithApple();
    const board = await demo.repository.getGroupLeaderboard(DEMO_GROUP_ID, {
      kind: 'week',
      day: TODAY,
    });
    expect(board.find((entry) => entry.userId === DEMO_USERS.omar)?.newPages).toBe(14);
  });

  it('shows the same people and the same pages in the example week', async () => {
    const demo = createDemoSocial({ today: () => TODAY, ownReadings: () => own });
    await demo.auth.signInWithApple();
    const board = await demo.repository.getGroupLeaderboard(DEMO_GROUP_ID, {
      kind: 'week',
      day: TODAY,
    });
    const week = demoGroupWeek(TODAY, own);
    expect(week).toEqual(board);
    // The people of the group: no Taghread, whose request is not accepted.
    expect(week.map((entry) => entry.userId).sort()).toEqual(
      [DEMO_USERS.mustapha, DEMO_USERS.omar, DEMO_USERS.sarah].sort(),
    );
  });

  it('follows what I read during the session', async () => {
    const live = new Map(own);
    const demo = createDemoSocial({ today: () => TODAY, ownReadings: () => live });
    await demo.auth.signInWithApple();
    live.set(TODAY, 10);
    const board = await demo.repository.getGroupLeaderboard(DEMO_GROUP_ID, {
      kind: 'week',
      day: TODAY,
    });
    expect(board.find((entry) => entry.userId === DEMO_USERS.omar)?.newPages).toBe(21);
  });
});
