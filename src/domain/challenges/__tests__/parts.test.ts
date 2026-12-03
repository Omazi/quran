import { addDays } from '@/domain/shared/local-date';

import {
  acceptInvitation,
  createChallenge,
  recordChallengePage,
  releaseJuzPart,
  takeJuzPart,
  viewFor,
  type Challenge,
  type KhatmaView,
} from '../index';
import {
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

function khatmaViewOf(challenge: Challenge, viewerId: string, today = START): KhatmaView {
  const view = viewFor(challenge, viewerId, today, RANGES);
  if (view.progress.kind !== 'group-khatma') throw new Error('expected a khatma');
  return view.progress;
}

function read(challenge: Challenge, readerId: string, pages: number[], date = START): Challenge {
  return pages.reduce(
    (current, page) => recordChallengePage(current, { readerId, page, date }, RANGES),
    challenge,
  );
}

describe('taking a part of a group khatma (the 30 juz of the memorial khatma)', () => {
  it('lets a member take a whole juz, before or after the start', () => {
    const taken = takeJuzPart(acceptedKhatma(), SARAH, 14, TODAY);
    expect(khatmaViewOf(taken, OMAR).cells[13]).toMatchObject({
      juz: 14,
      status: 'reading',
      holderIds: [SARAH],
    });
  });

  it('refuses a juz another member holds: part-taken', () => {
    const taken = takeJuzPart(acceptedKhatma(), SARAH, 14, TODAY);
    expectRefusal(() => takeJuzPart(taken, MUSTAPHA, 14, TODAY), 'part-taken');
  });

  it('lets a member hold several juz, and taking your own juz again changes nothing', () => {
    const taken = takeJuzPart(takeJuzPart(acceptedKhatma(), SARAH, 14, TODAY), SARAH, 15, TODAY);
    expect(khatmaViewOf(taken, SARAH).mine.map((part) => part.number)).toEqual([14, 15]);
    expect(takeJuzPart(taken, SARAH, 14, TODAY)).toEqual(taken);
  });

  it('refuses someone who is not a member, even an invited one who has not accepted', () => {
    expectRefusal(() => takeJuzPart(acceptedKhatma(), STRANGER, 3, TODAY), 'not-a-member');
    const waiting = createChallenge(newKhatma());
    expectRefusal(() => takeJuzPart(waiting, SARAH, 3, TODAY), 'not-a-member');
  });

  it.each([0, 31, 1.5, Number.NaN])('refuses the juz %p', (juz) => {
    expect(() => takeJuzPart(acceptedKhatma(), SARAH, juz, TODAY)).toThrow(RangeError);
  });

  it('refuses on an evening surah: it has no part to take', () => {
    expect(() => takeJuzPart(acceptedEveningSurah(), SARAH, 3, TODAY)).toThrow(TypeError);
  });

  it('refuses once the term is passed and nothing was extended: challenge-over', () => {
    const afterTerm = addDays(acceptedKhatma().endsOn, 1);
    expectRefusal(() => takeJuzPart(acceptedKhatma(), SARAH, 3, afterTerm), 'challenge-over');
  });
});

describe('counting the pages read (a page counts once)', () => {
  const withParts = () =>
    takeJuzPart(takeJuzPart(acceptedKhatma(), SARAH, 14, TODAY), MUSTAPHA, 15, TODAY);

  it('counts the pages of my part, once, however many times I read them', () => {
    const [firstPage] = juzPages(14);
    const once = read(withParts(), SARAH, [firstPage!]);
    const twice = read(once, SARAH, [firstPage!]);
    expect(khatmaViewOf(twice, SARAH).mine[0]).toMatchObject({ number: 14, pagesRead: 1 });
  });

  it('ignores a page outside my parts: it still counts in my garden, not here', () => {
    const [outside] = juzPages(3);
    const result = read(withParts(), SARAH, [outside!]);
    expect(result).toEqual(withParts());
  });

  it('does not count a page before the first day or after the last', () => {
    const [page] = juzPages(14);
    const challenge = withParts();
    expect(read(challenge, SARAH, [page!], TODAY)).toEqual(challenge);
    expect(read(challenge, SARAH, [page!], addDays(challenge.endsOn, 1))).toEqual(challenge);
    expect(read(challenge, SARAH, [page!], challenge.endsOn)).not.toEqual(challenge);
    expect(read(challenge, SARAH, [page!], START)).not.toEqual(challenge);
  });

  it('refuses a page that does not exist, a damaged date, a reader who is not a member', () => {
    expect(() => read(withParts(), SARAH, [0])).toThrow(RangeError);
    expect(() => read(withParts(), SARAH, [605])).toThrow(RangeError);
    expect(() => read(withParts(), SARAH, [14], '2026-02-30' as never)).toThrow(RangeError);
    expectRefusal(() => read(withParts(), STRANGER, [14]), 'not-a-member');
  });

  it('refuses on an evening surah', () => {
    expect(() => read(acceptedEveningSurah(), SARAH, [14])).toThrow(TypeError);
  });

  it('finishes the khatma on the day the last page of the 30th juz is read: succeeded', () => {
    let challenge = acceptedKhatma();
    for (let juz = 1; juz <= 30; juz += 1) {
      challenge = takeJuzPart(challenge, juz % 2 === 0 ? SARAH : OMAR, juz, TODAY);
    }
    challenge = read(
      challenge,
      OMAR,
      Array.from({ length: 30 }, (_, i) => i + 1)
        .filter((j) => j % 2 === 1)
        .flatMap(juzPages),
    );
    challenge = read(
      challenge,
      SARAH,
      Array.from({ length: 30 }, (_, i) => i + 1)
        .filter((j) => j % 2 === 0)
        .flatMap(juzPages),
      addDays(START, 3),
    );
    if (challenge.kind !== 'group-khatma') throw new Error('expected a khatma');
    expect(challenge.completedOn).toBe(addDays(START, 3));
    const progress = khatmaViewOf(challenge, OMAR, addDays(START, 3));
    expect(progress.juzDone).toBe(30);
  });
});

describe('giving back my part, anonymously', () => {
  const setup = () =>
    takeJuzPart(takeJuzPart(acceptedKhatma(), SARAH, 14, TODAY), MUSTAPHA, 15, TODAY);

  it('frees the juz again: it can be taken by someone else', () => {
    const freed = releaseJuzPart(setup(), SARAH, 14, START, RANGES);
    expect(khatmaViewOf(freed, OMAR).cells[13]).toMatchObject({ status: 'free', holderIds: [] });
    const retaken = takeJuzPart(freed, MUSTAPHA, 14, START);
    expect(khatmaViewOf(retaken, OMAR).cells[13]!.holderIds).toEqual([MUSTAPHA]);
  });

  it('keeps what was read: "Ce qui est lu reste lu", the next reader continues', () => {
    const pages = juzPages(14);
    const partly = read(setup(), SARAH, pages.slice(0, 5));
    const freed = releaseJuzPart(partly, SARAH, 14, START, RANGES);
    const retaken = takeJuzPart(freed, MUSTAPHA, 14, START);
    expect(khatmaViewOf(retaken, MUSTAPHA).mine.find((part) => part.number === 14)).toMatchObject({
      pagesRead: 5,
      nextPage: pages[5],
    });
  });

  it('leaves no trace of who gave it back in what the others see', () => {
    const before = viewFor(setup(), OMAR, START, RANGES);
    const after = viewFor(releaseJuzPart(setup(), SARAH, 14, START, RANGES), OMAR, START, RANGES);
    // What changes for the others: the juz is free, and nothing else. Not a name, not a day.
    expect(after.progress).toMatchObject({ juzFree: 29, juzReading: 1 });
    expect(before.progress).toMatchObject({ juzFree: 28, juzReading: 2 });
    const afterText = JSON.stringify(after);
    expect(afterText).not.toMatch(/gave|returned|released|rendu|rendue/i);
    const freedCell = (after.progress as KhatmaView).cells[13];
    expect(freedCell).toEqual({ juz: 14, status: 'free', holderIds: [] });
  });

  it('leaves no trace of who gave it back in the khatma itself, but the member list', () => {
    const freed = releaseJuzPart(setup(), SARAH, 14, START, RANGES);
    if (freed.kind !== 'group-khatma') throw new Error('expected a khatma');
    const juz14 = freed.shares.slice(26, 28);
    expect(JSON.stringify(juz14)).not.toContain(SARAH);
  });

  it('refuses a juz that is not mine, a juz not taken, a juz read to its end', () => {
    expectRefusal(() => releaseJuzPart(setup(), SARAH, 15, START, RANGES), 'part-not-yours');
    expectRefusal(() => releaseJuzPart(setup(), SARAH, 3, START, RANGES), 'part-not-yours');
    const done = read(setup(), SARAH, juzPages(14));
    expectRefusal(() => releaseJuzPart(done, SARAH, 14, START, RANGES), 'part-already-read');
  });

  it('refuses a non-member, a damaged juz, an evening surah, a challenge that is over', () => {
    expectRefusal(() => releaseJuzPart(setup(), STRANGER, 14, START, RANGES), 'not-a-member');
    expect(() => releaseJuzPart(setup(), SARAH, 0, START, RANGES)).toThrow(RangeError);
    expect(() => releaseJuzPart(acceptedEveningSurah(), SARAH, 1, START, RANGES)).toThrow(
      TypeError,
    );
    expectRefusal(
      () => releaseJuzPart(setup(), SARAH, 14, addDays(setup().endsOn, 1), RANGES),
      'challenge-over',
    );
  });
});

describe('the parts, for the one who looks', () => {
  it('shows me my parts with my pages, and the others as read, reading or free only', () => {
    const challenge = read(
      takeJuzPart(takeJuzPart(acceptedKhatma(), SARAH, 14, TODAY), MUSTAPHA, 15, TODAY),
      MUSTAPHA,
      juzPages(15).slice(0, 4),
    );
    const view = khatmaViewOf(challenge, SARAH);
    expect(view.mine.map((part) => part.number)).toEqual([14]);
    expect(view.cells[14]).toEqual({ juz: 15, status: 'reading', holderIds: [MUSTAPHA] });
    expect(
      view.cells.every((cell) => Object.keys(cell).sort().join() === 'holderIds,juz,status'),
    ).toBe(true);
    expect(view.juzTotal).toBe(30);
  });

  it('counts the juz read together (the figure of "21 juz lus ensemble")', () => {
    const challenge = read(takeJuzPart(acceptedKhatma(), SARAH, 14, TODAY), SARAH, juzPages(14));
    expect(khatmaViewOf(challenge, OMAR).juzDone).toBe(1);
    expect(khatmaViewOf(challenge, OMAR).cells[13]!.status).toBe('done');
  });

  it('accepts a new member who takes a part after others read', () => {
    const challenge = acceptInvitation(createChallenge(newKhatma()), SARAH, TODAY, 0);
    expect(takeJuzPart(challenge, SARAH, 1, TODAY).kind).toBe('group-khatma');
  });
});
