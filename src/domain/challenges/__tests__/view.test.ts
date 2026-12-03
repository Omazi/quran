import { addDays } from '@/domain/shared/local-date';

import {
  declineInvitation,
  invitationPreviewFor,
  recordChallengePage,
  recordEveningRead,
  takeJuzPart,
  viewFor,
  createChallenge,
  type Challenge,
  type ChallengeView,
} from '../index';
import {
  KHADIJA,
  MUSTAPHA,
  OMAR,
  RANGES,
  SARAH,
  START,
  STRANGER,
  TODAY,
  acceptedEveningSurah,
  acceptedKhatma,
  expectRefusal,
  juzPages,
  newKhatma,
} from '../test-support/challenge-test-kit';

/** Every list of strings in the value, with the path that led there. */
function listsOfStrings(value: unknown, path = 'view'): { path: string; list: string[] }[] {
  if (Array.isArray(value)) {
    if (value.length > 0 && value.every((item) => typeof item === 'string')) {
      return [{ path, list: value as string[] }];
    }
    return value.flatMap((item, index) => listsOfStrings(item, `${path}[${index}]`));
  }
  if (typeof value === 'object' && value !== null) {
    return Object.entries(value).flatMap(([key, item]) => listsOfStrings(item, `${path}.${key}`));
  }
  return [];
}

function keysOf(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(keysOf);
  if (typeof value === 'object' && value !== null) {
    return Object.entries(value).flatMap(([key, item]) => [key, ...keysOf(item)]);
  }
  return [];
}

/**
 * Omar, Sarah and Mustapha read very different amounts. Joined in this order: Omar, Sarah,
 * Mustapha. Quantity, from most to least: Mustapha, Omar, Sarah. Any list that came out sorted
 * by quantity would differ from the order they joined.
 */
function unevenKhatma(): Challenge {
  let challenge = acceptedKhatma();
  challenge = takeJuzPart(challenge, OMAR, 1, TODAY);
  challenge = takeJuzPart(challenge, SARAH, 2, TODAY);
  challenge = takeJuzPart(challenge, MUSTAPHA, 3, TODAY);
  challenge = takeJuzPart(challenge, MUSTAPHA, 4, TODAY);
  const read = (readerId: string, pages: number[]) => {
    for (const page of pages) {
      challenge = recordChallengePage(challenge, { readerId, page, date: START }, RANGES);
    }
  };
  read(MUSTAPHA, [...juzPages(3), ...juzPages(4)]);
  read(OMAR, juzPages(1));
  read(SARAH, juzPages(2).slice(0, 3));
  return challenge;
}

describe('no ranking anywhere', () => {
  const viewers = [OMAR, SARAH, MUSTAPHA];
  const joinOrder = [OMAR, SARAH, MUSTAPHA];

  it.each(viewers)(
    'puts the people in the order they joined for %s, never by what they read',
    (viewer) => {
      const view = viewFor(unevenKhatma(), viewer, addDays(START, 1), RANGES);
      expect(view.participantIds).toEqual(joinOrder);
      const lists = listsOfStrings(view).filter(({ list }) =>
        list.every((id) => joinOrder.includes(id)),
      );
      expect(lists.length).toBeGreaterThan(0);
      for (const { list } of lists) {
        const inJoinOrder = [...list].sort((a, b) => joinOrder.indexOf(a) - joinOrder.indexOf(b));
        expect(list).toEqual(inJoinOrder);
      }
    },
  );

  it('would catch a list ordered by quantity: the test data really differ in quantity', () => {
    const view = viewFor(unevenKhatma(), OMAR, addDays(START, 1), RANGES);
    if (view.progress.kind !== 'group-khatma') throw new Error('expected a khatma');
    const byQuantity = [MUSTAPHA, OMAR, SARAH];
    expect(byQuantity).not.toEqual(joinOrder);
    expect(view.progress.juzDone).toBe(3);
  });

  it('gives the same order of the people in a finished khatma, whoever read most', () => {
    let challenge = acceptedKhatma();
    for (let juz = 1; juz <= 30; juz += 1) {
      const holder = juz <= 20 ? MUSTAPHA : juz <= 29 ? OMAR : SARAH;
      challenge = takeJuzPart(challenge, holder, juz, TODAY);
      for (const page of juzPages(juz)) {
        challenge = recordChallengePage(challenge, { readerId: holder, page, date: START }, RANGES);
      }
    }
    const view = viewFor(challenge, SARAH, START, RANGES);
    expect(view.phase).toBe('succeeded');
    expect(view.participantIds).toEqual(joinOrder);
    for (const { list } of listsOfStrings(view).filter(({ list }) =>
      list.every((id) => joinOrder.includes(id)),
    )) {
      expect(list).toEqual([...list].sort((a, b) => joinOrder.indexOf(a) - joinOrder.indexOf(b)));
    }
  });

  it('puts those who read tonight in the order they joined, not the order they read in', () => {
    let challenge = acceptedEveningSurah();
    challenge = recordEveningRead(challenge, SARAH, START);
    challenge = recordEveningRead(challenge, OMAR, START);
    const view = viewFor(challenge, SARAH, START, RANGES);
    if (view.progress.kind !== 'evening-surah') throw new Error('expected a surah');
    expect(view.progress.readTonightIds).toEqual([OMAR, SARAH]);
  });

  it('has no field named like a rank, a score, a podium or a winner', () => {
    const views: ChallengeView[] = [
      viewFor(unevenKhatma(), OMAR, START, RANGES),
      viewFor(acceptedEveningSurah(), OMAR, START, RANGES),
    ];
    for (const view of views) {
      expect(
        keysOf(view).filter((key) =>
          /rank|score|leader|podium|winner|place|best|most|top/i.test(key),
        ),
      ).toEqual([]);
    }
  });

  it('gives no number about another person: the only per-person numbers are mine', () => {
    const view = viewFor(unevenKhatma(), SARAH, START, RANGES);
    if (view.progress.kind !== 'group-khatma') throw new Error('expected a khatma');
    // Cells of the others carry a status and their holders, never a count of pages.
    for (const cell of view.progress.cells) {
      expect(Object.keys(cell).sort()).toEqual(['holderIds', 'juz', 'status']);
    }
    expect(view.progress.mine.map((part) => part.number)).toEqual([2]);
  });

  it('shows the same shape to the one who read most and to the one who read least', () => {
    const most = viewFor(unevenKhatma(), MUSTAPHA, START, RANGES);
    const least = viewFor(unevenKhatma(), SARAH, START, RANGES);
    expect(
      keysOf(most.progress)
        .filter(
          (key) =>
            ![
              'mine',
              'number',
              'firstPage',
              'lastPage',
              'pagesRead',
              'pageCount',
              'nextPage',
              'isDone',
              'kind',
            ].includes(key),
        )
        .sort(),
    ).toEqual(
      keysOf(least.progress)
        .filter(
          (key) =>
            ![
              'mine',
              'number',
              'firstPage',
              'lastPage',
              'pagesRead',
              'pageCount',
              'nextPage',
              'isDone',
              'kind',
            ].includes(key),
        )
        .sort(),
    );
  });
});

describe('the view of one person', () => {
  it('says the phase, the days, the day of the challenge, and whether I am the creator', () => {
    const challenge = acceptedKhatma();
    const view = viewFor(challenge, SARAH, addDays(START, 2), RANGES);
    expect(view).toMatchObject({
      id: 'challenge-1',
      kind: 'group-khatma',
      name: 'Khatma de la famille',
      phase: 'running',
      startsOn: START,
      endsOn: challenge.endsOn,
      dayNumber: 3,
      isCreator: false,
      creatorId: OMAR,
    });
    expect(viewFor(challenge, OMAR, START, RANGES).isCreator).toBe(true);
  });

  it('has no day number before the start or after the end', () => {
    const challenge = acceptedKhatma();
    expect(viewFor(challenge, OMAR, TODAY, RANGES).dayNumber).toBeNull();
    expect(viewFor(challenge, OMAR, addDays(challenge.endsOn, 1), RANGES).dayNumber).toBeNull();
  });

  it('refuses someone who is not a member: they have an invitation, not a view', () => {
    expectRefusal(() => viewFor(acceptedKhatma(), STRANGER, START, RANGES), 'not-a-member');
    expectRefusal(
      () => viewFor(createChallenge(newKhatma()), SARAH, TODAY, RANGES),
      'not-a-member',
    );
  });

  it('hides the people the viewer must not see (a block, either way), and keeps the counts', () => {
    const challenge = takeJuzPart(
      takeJuzPart(acceptedKhatma(), SARAH, 14, TODAY),
      MUSTAPHA,
      15,
      TODAY,
    );
    const view = viewFor(challenge, OMAR, START, RANGES, new Set([SARAH]));
    expect(view.participantIds).toEqual([OMAR, MUSTAPHA]);
    if (view.progress.kind !== 'group-khatma') throw new Error('expected a khatma');
    expect(view.progress.cells[13]).toEqual({ juz: 14, status: 'reading', holderIds: [] });
    expect(view.progress.juzReading).toBe(2);
    expect(JSON.stringify(view)).not.toContain(SARAH);
  });

  it('hides the blocked from the evening readers too', () => {
    const challenge = recordEveningRead(acceptedEveningSurah(), SARAH, START);
    const view = viewFor(challenge, OMAR, START, RANGES, new Set([SARAH]));
    if (view.progress.kind !== 'evening-surah') throw new Error('expected a surah');
    expect(view.progress.readTonightIds).toEqual([]);
    expect(view.participantIds).toEqual([OMAR]);
  });

  it('offers the creator the extension only when it is possible', () => {
    const challenge = acceptedKhatma();
    expect(viewFor(challenge, OMAR, START, RANGES).canExtend).toBe(false);
    expect(viewFor(challenge, OMAR, addDays(challenge.endsOn, 1), RANGES).canExtend).toBe(true);
    expect(viewFor(challenge, SARAH, addDays(challenge.endsOn, 1), RANGES).canExtend).toBe(false);
  });

  it('refuses a damaged ranges list', () => {
    expect(() => viewFor(acceptedKhatma(), OMAR, START, RANGES.slice(1))).toThrow(RangeError);
  });
});

describe('the invitation, seen by the invited person', () => {
  it('says who invites, what, when, and with whom: the members so far, not the other invited', () => {
    const preview = invitationPreviewFor(createChallenge(newKhatma()), SARAH, TODAY);
    expect(preview).toEqual({
      challengeId: 'challenge-1',
      kind: 'group-khatma',
      name: 'Khatma de la famille',
      creatorId: OMAR,
      startsOn: START,
      endsOn: '2027-01-03',
      durationDays: 30,
      withIds: [OMAR],
    });
  });

  it('hides a blocked person from the "with whom"', () => {
    const preview = invitationPreviewFor(
      createChallenge(newKhatma()),
      SARAH,
      TODAY,
      new Set([OMAR]),
    );
    expect(preview.withIds).toEqual([]);
  });

  it('refuses a person who was not invited, who answered, or whose invitation is forgotten', () => {
    expectRefusal(
      () => invitationPreviewFor(createChallenge(newKhatma()), KHADIJA, TODAY),
      'no-invitation',
    );
    expectRefusal(
      () =>
        invitationPreviewFor(
          declineInvitation(createChallenge(newKhatma()), SARAH, TODAY),
          SARAH,
          TODAY,
        ),
      'invitation-answered',
    );
    expectRefusal(
      () => invitationPreviewFor(createChallenge(newKhatma()), SARAH, START),
      'invitation-expired',
    );
  });
});
