import { addDays } from '@/domain/shared/local-date';

import { recordEveningRead, viewFor, type Challenge, type EveningView } from '../index';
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
  friend,
} from '../test-support/challenge-test-kit';

function eveningViewOf(challenge: Challenge, viewerId: string, today = START): EveningView {
  const view = viewFor(challenge, viewerId, today, RANGES);
  if (view.progress.kind !== 'evening-surah') throw new Error('expected a surah');
  return view.progress;
}

describe('the evening surah: one reading a night, each at home', () => {
  it('records that I read the surah this evening', () => {
    const read = recordEveningRead(acceptedEveningSurah(), SARAH, START);
    expect(eveningViewOf(read, SARAH).iReadTonight).toBe(true);
    expect(eveningViewOf(read, OMAR).iReadTonight).toBe(false);
  });

  it('counts one reading per person per evening, however many times it is read', () => {
    const once = recordEveningRead(acceptedEveningSurah(), SARAH, START);
    const twice = recordEveningRead(once, SARAH, START);
    expect(twice).toEqual(once);
    if (twice.kind !== 'evening-surah') throw new Error('expected a surah');
    expect(twice.eveningReads).toHaveLength(1);
  });

  it('shows who read tonight, and nobody else: not who did not', () => {
    const three = acceptedEveningSurah({ invitees: [friend(SARAH), friend(MUSTAPHA)] });
    const read = recordEveningRead(recordEveningRead(three, SARAH, START), OMAR, START);
    const view = eveningViewOf(read, MUSTAPHA);
    expect(view.readTonightIds).toEqual([OMAR, SARAH]);
    expect(JSON.stringify(view)).not.toContain('missed');
  });

  it('counts the evenings read by someone, for the group', () => {
    let challenge = acceptedEveningSurah();
    challenge = recordEveningRead(challenge, SARAH, START);
    challenge = recordEveningRead(challenge, OMAR, addDays(START, 1));
    challenge = recordEveningRead(challenge, SARAH, addDays(START, 1));
    const view = eveningViewOf(challenge, OMAR, addDays(START, 2));
    expect(view.eveningsRead).toBe(2);
    expect(view.eveningsTotal).toBe(7);
  });

  it("gives me my own number of evenings and nobody else's", () => {
    let challenge = acceptedEveningSurah();
    challenge = recordEveningRead(challenge, SARAH, START);
    challenge = recordEveningRead(challenge, SARAH, addDays(START, 1));
    expect(eveningViewOf(challenge, SARAH, addDays(START, 2)).myEvenings).toBe(2);
    expect(eveningViewOf(challenge, OMAR, addDays(START, 2)).myEvenings).toBe(0);
  });

  it('does not count a reading before the first evening or after the last', () => {
    const challenge = acceptedEveningSurah();
    expect(recordEveningRead(challenge, SARAH, TODAY)).toEqual(challenge);
    expect(recordEveningRead(challenge, SARAH, addDays(challenge.endsOn, 1))).toEqual(challenge);
    expect(recordEveningRead(challenge, SARAH, challenge.endsOn)).not.toEqual(challenge);
  });

  it('refuses someone who is not a member', () => {
    expectRefusal(() => recordEveningRead(acceptedEveningSurah(), STRANGER, START), 'not-a-member');
  });

  it('refuses a damaged date and a khatma', () => {
    expect(() => recordEveningRead(acceptedEveningSurah(), SARAH, '2026-02-30' as never)).toThrow(
      RangeError,
    );
    expect(() => recordEveningRead(acceptedKhatma(), SARAH, START)).toThrow(TypeError);
  });

  it('is not counted when the challenge was stopped', () => {
    const stopped: Challenge = { ...acceptedEveningSurah(), stoppedOn: START };
    expect(recordEveningRead(stopped, SARAH, addDays(START, 1))).toEqual(stopped);
  });
});
