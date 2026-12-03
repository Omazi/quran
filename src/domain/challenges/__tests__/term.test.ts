import { addDays } from '@/domain/shared/local-date';

import {
  CHALLENGE_RULES,
  acceptInvitation,
  canExtendChallenge,
  createChallenge,
  extendChallenge,
  inviteToChallenge,
  leaveChallenge,
  phaseOf,
  recordChallengePage,
  recordEveningRead,
  stopChallenge,
  takeJuzPart,
  viewFor,
  type Challenge,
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
  friendsBond,
  juzPages,
  newKhatma,
} from '../test-support/challenge-test-kit';

const MEMBERS = [OMAR, SARAH, MUSTAPHA];

/** The first `count` juz are shared round the three members and read to their end on `date`. */
function khatmaWithJuzRead(count: number, date = START): Challenge {
  let challenge = acceptedKhatma();
  for (let juz = 1; juz <= 30; juz += 1) {
    challenge = takeJuzPart(challenge, MEMBERS[juz % 3]!, juz, TODAY);
  }
  for (let juz = 1; juz <= count; juz += 1) {
    for (const page of juzPages(juz)) {
      challenge = recordChallengePage(
        challenge,
        { readerId: MEMBERS[juz % 3]!, page, date },
        RANGES,
      );
    }
  }
  return challenge;
}

const progressOf = (challenge: Challenge, today: ReturnType<typeof addDays>) =>
  viewFor(challenge, OMAR, today, RANGES);

describe('the phases of a challenge', () => {
  it('is planned before its first day, running from the first to the last day, both included', () => {
    const challenge = acceptedKhatma();
    expect(phaseOf(challenge, TODAY)).toBe('planned');
    expect(phaseOf(challenge, START)).toBe('running');
    expect(phaseOf(challenge, challenge.endsOn)).toBe('running');
  });

  it('does not take place when nobody accepted: it starts with those who accepted, at least 2', () => {
    const alone = createChallenge(newKhatma());
    expect(phaseOf(alone, TODAY)).toBe('planned');
    expect(phaseOf(alone, START)).toBe('not-held');
    const two = acceptInvitation(alone, SARAH, TODAY, 0);
    expect(phaseOf(two, START)).toBe('running');
  });

  it('does not take place either when the others left before the start', () => {
    const left = leaveChallenge(
      acceptedKhatma({ invitees: [{ ...newKhatma().invitees[0]! }] }),
      SARAH,
      TODAY,
      RANGES,
    );
    expect(phaseOf(left, START)).toBe('not-held');
  });

  it('goes on when someone leaves a challenge that has begun, even if one person remains', () => {
    const khatma = acceptedKhatma({ invitees: [newKhatma().invitees[0]!] });
    const left = leaveChallenge(khatma, SARAH, START, RANGES);
    expect(phaseOf(left, START)).toBe('running');
  });

  it('is succeeded as soon as the 30 juz are read, even before the term', () => {
    const done = khatmaWithJuzRead(30, addDays(START, 9));
    expect(phaseOf(done, addDays(START, 9))).toBe('succeeded');
    const view = progressOf(done, addDays(START, 20));
    expect(view.phase).toBe('succeeded');
    expect(view.daysTaken).toBe(10);
  });

  it('is not kept when the term is passed with juz left: "21 juz lus ensemble"', () => {
    const challenge = khatmaWithJuzRead(21);
    const afterTerm = addDays(challenge.endsOn, 1);
    const view = progressOf(challenge, afterTerm);
    expect(view.phase).toBe('not-kept');
    expect(view.progress).toMatchObject({ kind: 'group-khatma', juzDone: 21, juzTotal: 30 });
  });

  it('never calls a challenge failed, lost or late: the vocabulary has none of these words', () => {
    const view = progressOf(khatmaWithJuzRead(21), addDays(acceptedKhatma().endsOn, 1));
    expect(JSON.stringify(view)).not.toMatch(/fail|lost|late|miss|échou|perdu|raté|retard/i);
  });

  it('is stopped when its creator stopped it, and nothing else is possible then', () => {
    const stopped = stopChallenge(acceptedKhatma(), OMAR, START);
    expect(phaseOf(stopped, START)).toBe('stopped');
    expect(phaseOf(stopped, addDays(START, 40))).toBe('stopped');
  });

  it('refuses a damaged day', () => {
    expect(() => phaseOf(acceptedKhatma(), '2026-02-30' as never)).toThrow(RangeError);
  });
});

describe('the evening surah ends by the number of evenings read', () => {
  it('is succeeded when as many evenings were read as the days planned', () => {
    let challenge = acceptedEveningSurah();
    for (let offset = 0; offset < 7; offset += 1) {
      challenge = recordEveningRead(
        challenge,
        offset % 2 === 0 ? SARAH : OMAR,
        addDays(START, offset),
      );
    }
    expect(phaseOf(challenge, addDays(START, 7))).toBe('succeeded');
    expect(progressOf(challenge, addDays(START, 7)).daysTaken).toBe(7);
  });

  it('is not kept when evenings are missing at the term: "5 soirs lus ensemble"', () => {
    let challenge = acceptedEveningSurah();
    for (let offset = 0; offset < 5; offset += 1) {
      challenge = recordEveningRead(challenge, SARAH, addDays(START, offset));
    }
    const view = progressOf(challenge, addDays(challenge.endsOn, 1));
    expect(view.phase).toBe('not-kept');
    expect(view.progress).toMatchObject({
      kind: 'evening-surah',
      eveningsRead: 5,
      eveningsTotal: 7,
    });
  });

  it('can still be caught up after an extension', () => {
    let challenge = acceptedEveningSurah();
    for (let offset = 0; offset < 5; offset += 1) {
      challenge = recordEveningRead(challenge, SARAH, addDays(START, offset));
    }
    const afterTerm = addDays(challenge.endsOn, 1);
    const extended = extendChallenge(challenge, OMAR, afterTerm, 10);
    const caught = recordEveningRead(
      recordEveningRead(extended, OMAR, afterTerm),
      OMAR,
      addDays(afterTerm, 1),
    );
    expect(phaseOf(caught, addDays(afterTerm, 1))).toBe('succeeded');
  });
});

describe('continuing: "Continuer 10 jours"', () => {
  const notKept = () => khatmaWithJuzRead(21);
  const afterTerm = () => addDays(notKept().endsOn, 1);

  it('gives 10 days from the day it is asked, and the parts keep their readers', () => {
    const extended = extendChallenge(notKept(), OMAR, afterTerm(), 10);
    expect(extended.endsOn).toBe(addDays(afterTerm(), 10));
    expect(extended.extendedOn).toBe(afterTerm());
    expect(phaseOf(extended, afterTerm())).toBe('running');
    const view = viewFor(extended, SARAH, afterTerm(), RANGES);
    expect(view.progress).toMatchObject({ juzDone: 21 });
    if (view.progress.kind !== 'group-khatma') throw new Error('expected a khatma');
    expect(view.progress.mine.length).toBeGreaterThan(0);
  });

  it('lets the last juz be read in the extra days, and succeeds', () => {
    const extended = extendChallenge(notKept(), OMAR, afterTerm(), 10);
    let challenge = extended;
    for (let juz = 22; juz <= 30; juz += 1) {
      for (const page of juzPages(juz)) {
        challenge = recordChallengePage(
          challenge,
          { readerId: MEMBERS[juz % 3]!, page, date: addDays(afterTerm(), 2) },
          RANGES,
        );
      }
    }
    expect(phaseOf(challenge, addDays(afterTerm(), 2))).toBe('succeeded');
  });

  it('is not kept again if the extra days pass: no second extension', () => {
    const extended = extendChallenge(notKept(), OMAR, afterTerm(), 10);
    const afterExtension = addDays(extended.endsOn, 1);
    expect(phaseOf(extended, afterExtension)).toBe('not-kept');
    expect(canExtendChallenge(extended, OMAR, afterExtension)).toBe(false);
    expectRefusal(() => extendChallenge(extended, OMAR, afterExtension, 10), 'already-extended');
  });

  it('is for the creator only', () => {
    expectRefusal(() => extendChallenge(notKept(), SARAH, afterTerm(), 10), 'not-the-creator');
    expect(canExtendChallenge(notKept(), SARAH, afterTerm())).toBe(false);
    expect(canExtendChallenge(notKept(), OMAR, afterTerm())).toBe(true);
  });

  it('is possible only when the term is passed with the challenge not kept', () => {
    expectRefusal(() => extendChallenge(notKept(), OMAR, START, 10), 'cannot-extend');
    expectRefusal(() => extendChallenge(notKept(), OMAR, notKept().endsOn, 10), 'cannot-extend');
    const done = khatmaWithJuzRead(30);
    expectRefusal(() => extendChallenge(done, OMAR, afterTerm(), 10), 'cannot-extend');
    expectRefusal(
      () => extendChallenge(createChallenge(newKhatma()), OMAR, afterTerm(), 10),
      'cannot-extend',
    );
    expect(canExtendChallenge(done, OMAR, afterTerm())).toBe(false);
  });

  it('is of 10 days at most, and at least 1', () => {
    expect(() => extendChallenge(notKept(), OMAR, afterTerm(), 1)).not.toThrow();
    expectRefusal(
      () => extendChallenge(notKept(), OMAR, afterTerm(), CHALLENGE_RULES.maxExtensionDays + 1),
      'extension-too-long',
    );
    for (const days of [0, -1, 2.5, Number.NaN]) {
      expect(() => extendChallenge(notKept(), OMAR, afterTerm(), days)).toThrow(RangeError);
    }
  });
});

describe('stopping, for everyone: only the creator', () => {
  it('refuses the others', () => {
    expectRefusal(() => stopChallenge(acceptedKhatma(), SARAH, START), 'not-the-creator');
  });

  it('can stop a challenge that is only planned', () => {
    expect(phaseOf(stopChallenge(acceptedKhatma(), OMAR, TODAY), TODAY)).toBe('stopped');
  });

  it('refuses to stop what is over already, or stopped already', () => {
    const stopped = stopChallenge(acceptedKhatma(), OMAR, START);
    expectRefusal(() => stopChallenge(stopped, OMAR, START), 'challenge-over');
    expectRefusal(
      () => stopChallenge(khatmaWithJuzRead(30), OMAR, addDays(START, 2)),
      'challenge-over',
    );
  });

  it('closes the parts and the readings', () => {
    const stopped = stopChallenge(acceptedKhatma(), OMAR, START);
    expectRefusal(() => takeJuzPart(stopped, SARAH, 1, START), 'challenge-over');
    expect(stopped.stoppedOn).toBe(START);
  });
});

describe('leaving, without a word to the others', () => {
  it('frees the parts not read to their end, keeps those read', () => {
    let challenge = takeJuzPart(takeJuzPart(acceptedKhatma(), SARAH, 14, TODAY), SARAH, 15, TODAY);
    for (const page of juzPages(14)) {
      challenge = recordChallengePage(challenge, { readerId: SARAH, page, date: START }, RANGES);
    }
    const left = leaveChallenge(challenge, SARAH, START, RANGES);
    const view = viewFor(left, OMAR, START, RANGES);
    if (view.progress.kind !== 'group-khatma') throw new Error('expected a khatma');
    expect(view.progress.cells[13]).toMatchObject({ status: 'done' });
    expect(view.progress.cells[14]).toEqual({ juz: 15, status: 'free', holderIds: [] });
  });

  it('removes the person from the list of people, keeping their reading in the counts', () => {
    const left = leaveChallenge(acceptedKhatma(), SARAH, START, RANGES);
    expect(viewFor(left, OMAR, START, RANGES).participantIds).toEqual([OMAR, MUSTAPHA]);
    expect(left.members.find((member) => member.userId === SARAH)?.leftOn).toBe(START);
  });

  it('does not count as a challenge of the person any more, and cannot be invited again here', () => {
    const left = leaveChallenge(acceptedKhatma(), SARAH, TODAY, RANGES);
    expectRefusal(() => acceptInvitation(left, SARAH, TODAY, 0), 'invitation-answered');
    expectRefusal(
      () => inviteToChallenge(left, OMAR, { userId: SARAH, bond: friendsBond(OMAR, SARAH) }, TODAY),
      'already-left',
    );
    expectRefusal(
      () =>
        leaveChallenge(
          acceptedKhatma({ invitees: [newKhatma().invitees[0]!] }),
          OMAR,
          START,
          RANGES,
        ),
      'creator-must-stop',
    );
  });

  it('refuses someone who is not a member, or who left already, or when the challenge is over', () => {
    expectRefusal(() => leaveChallenge(acceptedKhatma(), STRANGER, START, RANGES), 'not-a-member');
    const left = leaveChallenge(acceptedKhatma(), SARAH, START, RANGES);
    expectRefusal(() => leaveChallenge(left, SARAH, START, RANGES), 'not-a-member');
    const stopped = stopChallenge(acceptedKhatma(), OMAR, START);
    expectRefusal(() => leaveChallenge(stopped, SARAH, START, RANGES), 'challenge-over');
  });

  it('works for an evening surah', () => {
    const left = leaveChallenge(acceptedEveningSurah(), SARAH, START, RANGES);
    expect(left.members.find((member) => member.userId === SARAH)?.leftOn).toBe(START);
  });

  it('refuses a person who was only invited', () => {
    expectRefusal(
      () => leaveChallenge(createChallenge(newKhatma()), KHADIJA, START, RANGES),
      'not-a-member',
    );
  });
});
